import os
from PIL import Image, ImageDraw

def create_gradient_circle(size):
    # Create image with transparent background
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Calculate scale factor relative to 128px
    scale = size / 128.0
    
    # Coordinates of circle
    offset = 4 * scale
    r = (size - 2 * offset) / 2
    cx, cy = size / 2, size / 2
    
    # Draw radial gradient by drawing concentric circles
    steps = 30
    for i in range(steps):
        t = i / float(steps)
        # Gradient from Indigo #4f46e5 (79, 70, 229) to Violet #8b5cf6 (139, 92, 246)
        r_val = int(79 + (139 - 79) * t)
        g_val = int(70 + (92 - 70) * t)
        b_val = int(229 + (246 - 229) * t)
        
        curr_r = r * (1.0 - t * 0.15)
        draw.ellipse([cx - curr_r, cy - curr_r, cx + curr_r, cy + curr_r], 
                     fill=(r_val, g_val, b_val, 255))

    # Draw a book symbol
    # We define the coordinates for a 128x128 grid and scale them
    def s(val):
        return val * scale

    # Left page polygon
    left_page = [
        (s(64), s(48)),
        (s(48), s(44)),
        (s(36), s(48)),
        (s(36), s(80)),
        (s(48), s(76)),
        (s(64), s(80))
    ]
    
    # Right page polygon
    right_page = [
        (s(64), s(48)),
        (s(80), s(44)),
        (s(92), s(48)),
        (s(92), s(80)),
        (s(80), s(76)),
        (s(64), s(80))
    ]
    
    # Draw pages with slightly different colors for depth (white and off-white)
    draw.polygon(left_page, fill=(245, 245, 255, 255))
    draw.polygon(right_page, fill=(255, 255, 255, 255))
    
    # Draw center line/spine
    draw.line([(s(64), s(48)), (s(64), s(80))], fill=(200, 200, 220, 255), width=int(max(1, 2 * scale)))
    
    # Draw lines on the left page to represent text lines
    draw.line([(s(42), s(56)), (s(58), s(53))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))
    draw.line([(s(42), s(64)), (s(58), s(61))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))
    draw.line([(s(42), s(72)), (s(58), s(69))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))

    # Draw lines on the right page to represent text lines
    draw.line([(s(70), s(53)), (s(86), s(56))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))
    draw.line([(s(70), s(61)), (s(86), s(64))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))
    draw.line([(s(70), s(69)), (s(86), s(72))], fill=(180, 180, 210, 255), width=int(max(1, 1.5 * scale)))

    return img

def main():
    os.makedirs("icons", exist_ok=True)
    sizes = [16, 32, 48, 128]
    for size in sizes:
        img = create_gradient_circle(size)
        img.save(f"icons/icon-{size}.png")
        print(f"Generated icons/icon-{size}.png")

if __name__ == "__main__":
    main()
