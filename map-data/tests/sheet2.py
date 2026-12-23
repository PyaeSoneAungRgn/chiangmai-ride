import sys;from PIL import Image
pre=sys.argv[1];L=sys.argv[2].split(',');n=2;w,h=Image.open(f'{pre}-{L[0]}.jpg').size;n=2 if w>=h else 4;im=Image.new('RGB',(w*n,h*-(-len(L)//n)))
for i,x in enumerate(L): im.paste(Image.open(f'{pre}-{x}.jpg'),((i%n)*w,(i//n)*h))
im.save('/root/game/os/sheet.jpg',quality=85)
