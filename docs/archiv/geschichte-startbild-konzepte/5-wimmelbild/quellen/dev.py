"""blender --background --python dev.py -- <raw.exr> <out.png> <view>   develops again without rendering"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, OpenImageIO as oiio
from lib import srgb, HERE
a = sys.argv[sys.argv.index('--') + 1:]
VIEW, HORIZON = a[2], {'haupt': .088, 'nah': None, 'handy': .075}[a[2]]
raw, OUT = os.path.abspath(a[0]), a[1]
i = oiio.ImageInput.open(raw); print(i.spec().channelnames)
exec(open(os.path.join(HERE, 'develop.py'), encoding='utf8').read())
