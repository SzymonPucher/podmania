"""Run blender -b --factory-startup --python scripts/blender/build_biomes.py from the project root."""
from math import tau
from pathlib import Path
import sys
import tempfile

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from build_dustveil import PROFILES, fractures, material, noise, sculpt
from podkit import export_glb

# Carving strength, joint count, radius of each axial section from foot to cap.
# The same low-frequency shape is used for all three detail levels.
SHAPES = {
    'desert': (1., 0, [1, .84, .66, .72, .57, .46, .54, .38, .26]),
    'volcanic': (.44, 6, [1, .96, .91, .86, .88, .8, .83, .8, .69]),
    'glacier': (.64, 5, [1, .89, .83, .71, .53, .47, .28, .23, .04]),
    'desert_geode': (.44, 8, [1, .94, .72, .67, .69, .4, .45, .34, .27]),
    'badlands': (.73, 0, [1, .71, .58, .48, .37, .33, .36, .72, .58]),
    'skyway': (.67, 8, [1, .89, .74, .72, .61, .66, .58, .51, .42]),
    'starlight': (.52, 4, [1, .94, .72, .57, .62, .41, .36, .25, .16]),
}


def bake(biome, surface, size):
    """Wrap the relief before taking derivatives so the lighting tiles with the color."""
    rng = np.random.default_rng(815 + list(SHAPES).index(biome)*7 + len(surface))
    y, x = np.indices((size, size), dtype=float) / size
    grain = rng.standard_normal(x.shape)
    cloud = noise(x, y, 4, 6, rng)
    grit = sum(noise(x, y, k, k, rng) for k in (22, 53, 117, 244))
    flow = x + .008*cloud + .0013*grit
    bed = y + .032*cloud + .004*noise(x, y, 14, 11, rng) + .001*grit
    wind = noise(flow, y, 65, 4, rng) + .45*noise(flow, y, 162, 11, rng)
    road = surface == 'sand'
    weathered = surface == 'weathered'
    nx, ny = (15, 13) if road else (9, 8) if weathered else (6, 4)
    if biome in ('glacier', 'volcanic') and not road:
        nx, ny = 16, 3
    dist, facet = fractures(flow, bed, nx, ny, rng)
    joint = np.exp(-dist*26) * np.clip(.63 + cloud, .1, 1)
    lamina = noise(x, bed, 6, 36, rng) + .62*noise(x, bed, 16, 141, rng)
    value = .83 + .056*cloud + .031*grit + .028*grain
    height = .38*grit + .11*grain
    tint = (1, .985, .965)

    if biome == 'starlight' and road:
        # Loose angular chips of different sizes pressed into fine lunar dust.
        chips = np.zeros_like(x)
        for count, radius in [(9600, 3), (2400, 6), (420, 13)]:
            v, u = np.mgrid[-radius:radius+1, -radius:radius+1] / radius
            for i, j in rng.integers(0, size, (count, 2)):
                angle = rng.uniform(0, tau)
                a = u*np.cos(angle) + v*np.sin(angle)
                b = (v*np.cos(angle) - u*np.sin(angle))*rng.uniform(1, 2)
                chip = np.clip(1 - np.maximum.reduce([abs(a), abs(b), .76*abs(a+b)]), 0, 1)
                patch = np.ix_(np.arange(i-radius, i+radius+1)%size, np.arange(j-radius, j+radius+1)%size)
                chips[patch] = np.maximum(chips[patch], np.sqrt(chip)*radius)
        shadow = np.roll(chips, 2, 1) - chips
        value = .68 + .085*cloud + .065*wind + .052*grit + .05*grain - .14*shadow - .13*joint
        height = .54*grit + .17*grain + .31*wind + chips*1.35 - joint
    elif biome == 'starlight':
        # Intersecting faults and fine splinters in the exposed basalt.
        split, block = fractures(flow + .014*cloud + .003*grit, bed + .009*grit, 12, 9, rng)
        fault = np.exp(-dist*16) + np.exp(-split*31)*np.clip(.6+cloud, .1, 1)
        value = .75 + .11*cloud + .066*grit + .032*grain + .12*facet + .06*block - .49*fault
        height = .96*grit + .18*grain + 2.8*facet + 1.4*block - 5.8*fault + .4*lamina
    elif not road:
        # Long strata, cooling joints, ice fractures or polished mineral planes.
        relief = {'desert': 1.5, 'badlands': 2., 'glacier': .52, 'volcanic': .19,
                  'desert_geode': .55, 'starlight': .32, 'skyway': .8}[biome]
        strength = 1 if weathered else .72
        value += .072*relief*lamina + strength*(.09*facet - .42*joint) + .04*wind
        height += relief*lamina + strength*(3*facet - 6*joint) + .5*wind
        if biome in ('glacier', 'starlight', 'desert_geode'):
            value += .24*np.exp(-dist*72)
            tint = (.91, .98, 1.)
    elif biome == 'desert_geode':
        # The arena floor is polished malachite with pale concentric growth
        # bands interrupted by irregular inclusions and hairline gold seams.
        bands = np.sin(tau*(3*flow + 2*bed + 1.7*cloud + .05*grit))
        seam = np.exp(-dist*44)
        veins = np.maximum(0, bands)**8
        value = .79 + .064*cloud + .04*wind + .022*grit + .05*facet + .013*grain
        tint = np.stack([.75 + .2*veins + 1.7*seam, .94 + .12*bands + .46*seam,
                         .9 + .09*bands - .37*seam], axis=-1)
        height = .18*grit + .28*wind - 1.2*seam + .34*veins + .035*grain
    elif biome == 'skyway':
        # Brushed alloy panels, paired brass expansion strips and recessed fasteners.
        dx, dy = np.abs((x*4+.5) % 1-.5), np.abs((y*2+.5) % 1-.5)
        panel = np.maximum(np.exp(-dx*85), np.exp(-dy*145))
        stud = np.exp(-((dx-.055)**2 + (dy*2-.052)**2)*5100)
        trim = np.exp(-((dx-.025)*140)**2)
        value += .048*wind - .42*panel - .52*stud + .13*trim
        height = .13*wind - 3*panel - 2*stud + .42*trim + .028*grain
        tint = (.94, .97, 1.)
    elif biome == 'glacier':
        scratches = np.maximum(0, noise(flow, y, 239, 5, rng)-.44)
        value += .065*wind + .19*scratches - .19*joint + .04*facet
        height = .12*grit + .38*wind - 2*joint - 1.4*scratches
        tint = (.92, .99, 1.)
    elif biome == 'volcanic':
        pores = np.maximum(0, grit-1.6)
        value += .05*wind - .36*joint + .09*facet - .23*pores
        height += .36*wind - 3*joint + 1.2*facet - 2*pores
    else:
        ripple = np.sin(tau*(24*bed + 1.7*cloud))
        pebbles = np.maximum(0, grit-1.48)
        value += .038*wind + .032*ripple - .18*pebbles
        height += .36*ripple + 1.9*pebbles + .22*wind
        if biome == 'badlands':
            value += .058*facet - .26*joint
            height -= 2.8*joint
        tint = (1., .96, .91)

    normal = np.stack([np.roll(height, 1, i) - np.roll(height, -1, i) for i in [1, 0]]
                      + [np.full_like(height, 2.)], axis=-1)
    normal = .5 + .5*normal/np.linalg.norm(normal, axis=-1, keepdims=True)
    return np.clip(value[..., None]*tint, 0, 1), normal


def build(biome):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    relief, facets, shape = SHAPES[biome]
    profiles = dict(PROFILES)
    for kind in ('tower', 'fin', 'mesa', 'ridge', 'needle'):
        spread = {'mesa': .32, 'ridge': .14, 'needle': -.12}.get(kind, 0)
        profiles[kind] = [(i/8, max(.035, radius + spread*i/8)) for i, radius in enumerate(shape)]
    with tempfile.TemporaryDirectory() as directory:
        road, cliff = (1024, 640) if biome == 'desert' else (1280, 1024)
        mats = {key: material(key, directory, bake(biome, key, road if key == 'sand' else cliff))
                for key in ('sand', 'sandstone', 'weathered')}
        nodes = {}
        for kind in profiles:
            mat = mats[{'shale': 'sand', 'tower': 'sandstone'}.get(kind, 'weathered')]
            for level in range(3):
                obj = sculpt(kind, level, mat, profiles, relief, facets)
                nodes[obj.name] = obj
        export_glb(nodes, f'src/assets/models/environment/{biome}.glb', quality=89 if biome == 'desert' else 94)


if __name__ == '__main__':
    targets = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else SHAPES
    for name in targets:
        build(name)
