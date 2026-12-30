"""Foto suku cadang Balap Mobil Rakitan untuk kartu di bengkel, dari GLB yang sama dengan yang dimainkan.

    pip install bpy pillow
    python scripts/blender/part_photos.py
"""
import os, re
import bpy
from mathutils import Vector
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")); GLB = f"{ROOT}/public/assets/models/vehicles/rakitan.glb"; OUT = f"{ROOT}/public/assets/parts"
SLOTS = ["skin", "hair", "shirt", "pants", "shoes", "accent", "white", "dark", "pink", "metal", "glass", "wood", "leaf", "leaf2", "stone", "gold"]
BASE = dict(skin="#ff4438", hair="#56618f", pants="#3f62d9", shoes="#4f8cff", white="#ffffff", dark="#2a3462", pink="#ff6a2b", metal="#b6c1dc", glass="#2fc8f0", wood="#b0784a", leaf="#c4ebfa", leaf2="#ff7a4a", stone="#97a1bd", gold="#ffc52e")
PAINT = [("#ff6a2b", "#ffffff"), ("#2f7df6", "#ffd23f"), ("#ffc52e", "#ffffff")]
def shoot(name, show, cam, look, lens=70, paint=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=GLB); sc = bpy.context.scene; col = {**BASE, "shirt": PAINT[paint][0], "accent": PAINT[paint][1]}
    img = bpy.data.images.new("palet", 16, 1); img.pixels = [v for s in SLOTS for v in [int(col[s][i:i + 2], 16) / 255 for i in (1, 3, 5)] + [1]]; m = bpy.data.materials.new("m"); m.use_nodes = True; t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img; t.interpolation = "Closest"; b = m.node_tree.nodes["Principled BSDF"]; m.node_tree.links.new(t.outputs[0], b.inputs[0]); b.inputs["Roughness"].default_value = 0.4
    for o in list(bpy.data.objects):
        if o.type == "MESH": o.data.materials.clear(); o.data.materials.append(m); o.hide_render = o.name not in show
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.75, 0.85, 1, 1); bg.inputs[1].default_value = 0.9
    sun = bpy.data.lights.new("s", "SUN"); sun.energy = 3.4; so = bpy.data.objects.new("s", sun); so.rotation_euler = (0.6, 0.35, 0.5); sc.collection.objects.link(so)
    c = bpy.data.cameras.new("c"); c.lens = lens; co = bpy.data.objects.new("c", c); co.location = cam; co.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = "CYCLES"; sc.cycles.samples = 48; sc.cycles.use_denoising = False; sc.render.film_transparent = True; sc.view_settings.view_transform = "Standard"; sc.render.resolution_x, sc.render.resolution_y = 640, 400; sc.render.filepath = "/tmp/part.png"; bpy.ops.render.render(write_still=True)
    im = Image.open("/tmp/part.png").convert("RGBA"); box = im.getbbox(); im = im.crop(box); im.thumbnail((288, 176), Image.LANCZOS); out = Image.new("RGBA", (300, 184)); out.paste(im, ((300 - im.width) // 2, (184 - im.height) // 2)); out.save(f"{OUT}/{name}.webp", quality=82, method=6); print("FOTO", name, os.path.getsize(f"{OUT}/{name}.webp"))
os.makedirs(OUT, exist_ok=True); FRONT, BACK = (3.2, -4.6, 2.5), (3.0, 4.6, 2.4)
for i in range(3):
    whole = [f"rangka_{i}", f"bodi_{i}", f"mesin_{i}", f"depan_{i}", f"belakang_{i}", f"suspensi_{i}", f"sayap_{i}", f"turbo_{i}", "setang_bentuk"]
    shoot(f"mobil_{i}", whole, FRONT, (0, -0.1, 0.55), 48, i); shoot(f"rangka_{i}", [f"rangka_{i}", f"kandang_{i}"], FRONT, (0, 0, 0.55), 56); shoot(f"bodi_{i}", [f"bodi_{i}"], FRONT, (0, -0.1, 0.55), 48, i)
    shoot(f"mesin_{i}", [f"mesin_{i}"], (1.4, 2.7, 2.1), (0, 0.95, 0.86), 62); shoot(f"suspensi_{i}", [f"suspensi_{i}"], (2.5, -2.9, 1.3), (0.4, -0.8, 0.42), 105)
    shoot(f"sayap_{i}", [f"sayap_{i}"], (2.4, 4.6, 2.2), (0, 1.4, 1)); shoot(f"turbo_{i}", [f"turbo_{i}"], (1.7, 4.0, 1.3), (0, 1.5, 0.4))
for i in range(5): shoot(f"ban_{i}", [f"belakang_{i}"], (3.6, 0.1, 1.0), (0.7, 0.86, 0.34), 90)
