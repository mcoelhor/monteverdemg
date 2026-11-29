# Gera as artes 1080x1350 do Instagram do guia. Uso: python3 gerar.py posts.json pasta_saida
# Modelos: arte, tela (print do app), lista, chat, frase. Fontes: Playfair Display (fontes/) e Inter (sistema).
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import json, os
W,H=1080,1350
import sys
BASE=os.path.dirname(os.path.abspath(__file__))
REPO=os.path.abspath(os.path.join(BASE,'..','..'))
F=os.path.join(BASE,'fontes')+'/'
INTER=F
def fnt(n,s): return ImageFont.truetype(n,s)
PF7=lambda s: fnt(F+'Playfair-700.ttf',s)
PF6=lambda s: fnt(F+'Playfair-600.ttf',s)
PFI=lambda s: fnt(F+'PlayfairItalic-500.ttf',s)
IN =lambda s: fnt(INTER+'Inter-Regular.otf',s)
INM=lambda s: fnt(INTER+'Inter-Medium.otf',s)
INS=lambda s: fnt(INTER+'Inter-SemiBold.otf',s)
INB=lambda s: fnt(INTER+'Inter-Bold.otf',s)
ESC=(23,35,30); MUSGO=(88,118,96); NEVOA=(248,246,241); TXT=(43,47,42); LEVE=(107,114,105); MADEIRA=(176,141,107); BROTO=(228,236,229); CREME=(239,234,226); SOS=(179,38,30)
MARCA=os.path.join(REPO,'public','marca')+'/'
ARTE=Image.open(os.path.join(REPO,'public','email','cabecalho.jpg')).convert('RGB')
PR=os.path.join(BASE,'prints')+'/'

def logo(cor, larg):
    lg=Image.open(MARCA+'logo.png').convert('RGBA')
    a=lg.split()[3]
    sol=Image.new('RGBA',lg.size,cor+(255,)); sol.putalpha(a)
    return sol.resize((larg, round(lg.height*larg/lg.width)), Image.LANCZOS)

def quebra(d, txt, fonte, larg):
    linhas=[]
    for par in txt.split('\n'):
        l=''
        for p in par.split(' '):
            t=(l+' '+p).strip()
            if d.textlength(t,font=fonte)<=larg: l=t
            else: linhas.append(l); l=p
        linhas.append(l)
    return linhas

def bloco(d, x, y, txt, fonte, cor, larg, esp=1.18):
    lh=round(fonte.size*esp)
    for l in quebra(d,txt,fonte,larg):
        d.text((x,y),l,font=fonte,fill=cor); y+=lh
    return y

def kicker(d,x,y,txt,cor):
    f=INB(26); t=txt.upper(); xx=x
    for ch in t:
        d.text((xx,y),ch,font=f,fill=cor); xx+=d.textlength(ch,font=f)+3.2
    return y+44

def rodape(im, escuro):
    d=ImageDraw.Draw(im)
    cor = NEVOA if escuro else ESC
    lg=logo(cor, 210); im.alpha_composite(lg,(72,H-72-lg.height+8))
    f=INS(28); u='monteverdemg.com.br'
    d.text((W-72-d.textlength(u,font=f), H-92), u, font=f, fill=(cor if escuro else MUSGO))

def cover(img, w, h, foco=0.5):
    s=max(w/img.width, h/img.height); im=img.resize((round(img.width*s)+1, round(img.height*s)+1), Image.LANCZOS)
    x=round((im.width-w)*foco); y=round((im.height-h)*0.0)
    return im.crop((x,y,x+w,y+h))

def celular(print_path, larg=520, corte=None):
    sc=Image.open(print_path).convert('RGB')
    sc=sc.resize((larg, round(sc.height*larg/sc.width)), Image.LANCZOS)
    b=22; r=58
    fr=Image.new('RGBA',(larg+2*b, sc.height+2*b),(0,0,0,0))
    m=Image.new('L',fr.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,fr.width-1,fr.height-1),r,fill=255)
    preto=Image.new('RGBA',fr.size,(18,20,19,255)); fr.paste(preto,(0,0),m)
    ms=Image.new('L',sc.size,0); ImageDraw.Draw(ms).rounded_rectangle((0,0,sc.width-1,sc.height-1),r-b+4,fill=255)
    fr.paste(sc,(b,b),ms)
    return fr

def sombra(im, peca, pos, raio=40, alfa=110):
    s=Image.new('RGBA',im.size,(0,0,0,0))
    m=peca.split()[3].point(lambda v: alfa if v>0 else 0)
    s.paste((0,0,0,255),(pos[0]+10,pos[1]+24),m)
    s=s.filter(ImageFilter.GaussianBlur(raio)); im.alpha_composite(s)
    im.alpha_composite(peca,pos)

# ---------- modelos ----------
def m_arte(p):
    im=Image.new('RGBA',(W,H),NEVOA+(255,))
    art=cover(ARTE, W, 700, p.get('foco',0.5)).convert('RGBA'); im.alpha_composite(art,(0,0))
    d=ImageDraw.Draw(im); x=72; y=740
    y=kicker(d,x,y,p['kicker'],MUSGO)
    y=bloco(d,x,y,p['titulo'],PF7(p.get('tam',86)),TXT,W-144,1.08)+30
    bloco(d,x,y,p['sub'],IN(36),LEVE,W-144,1.4)
    rodape(im,False); return im

def m_tela(p):
    fundo = ESC if p.get('escuro',True) else NEVOA
    esc = p.get('escuro',True)
    im=Image.new('RGBA',(W,H),fundo+(255,)); d=ImageDraw.Draw(im)
    x=72; y=96
    y=kicker(d,x,y,p['kicker'],(176,204,182) if esc else MUSGO)
    y=bloco(d,x,y,p['titulo'],PF7(p.get('tam',78)),NEVOA if esc else TXT,W-144,1.08)+26
    y=bloco(d,x,y,p['sub'],IN(34),(205,214,206) if esc else LEVE,W-144,1.4)
    cel=celular(PR+p['print'], 660)
    topo=max(y+44, 430)
    sombra(im, cel, ((W-cel.width)//2, topo))
    # faixa do rodapé por cima do celular
    faixa=Image.new('RGBA',(W,170),fundo+(255,))
    g=Image.new('L',(1,170)); [g.putpixel((0,i), min(255,int(255*(i/60)))) for i in range(170)]
    faixa.putalpha(g.resize((W,170)))
    im.alpha_composite(faixa,(0,H-170))
    rodape(im,esc); return im

def m_lista(p):
    esc=p.get('escuro',False); fundo=ESC if esc else NEVOA
    im=Image.new('RGBA',(W,H),fundo+(255,)); d=ImageDraw.Draw(im)
    x=72; ft=PF7(p.get('tam',84)); fa=INB(42); fb=IN(34)
    def altura():
        h=44+len(quebra(d,p['titulo'],ft,W-144))*round(ft.size*1.08)+56
        for a,b in p['itens']:
            hh=len(quebra(d,a,fa,W-144-104))*round(42*1.25)
            if b: hh+=4+len(quebra(d,b,fb,W-144-104))*round(34*1.35)
            h+=max(hh,76)+40
        return h
    y=max(100,(H-190-altura())//2+20)
    y=kicker(d,x,y,p['kicker'],(176,204,182) if esc else MUSGO)
    y=bloco(d,x,y,p['titulo'],ft,NEVOA if esc else TXT,W-144,1.08)+56
    for i,(a,b) in enumerate(p['itens'],1):
        d.ellipse((x,y,x+72,y+72),fill=MUSGO if not esc else (176,204,182))
        n=str(i) if p.get('numeros',True) else '•'
        fn=INB(34); d.text((x+36-d.textlength(n,font=fn)/2,y+15),n,font=fn,fill=NEVOA if not esc else ESC)
        yy=bloco(d,x+104,y+4,a,fa,NEVOA if esc else TXT,W-144-104,1.25)
        if b: yy=bloco(d,x+104,yy+4,b,fb,(205,214,206) if esc else LEVE,W-144-104,1.35)
        y=max(yy,y+76)+40
    rodape(im,esc); return im

def m_chat(p):
    im=Image.new('RGBA',(W,H),NEVOA+(255,)); d=ImageDraw.Draw(im)
    x=72; y=110
    y=kicker(d,x,y,p['kicker'],MUSGO)
    y=bloco(d,x,y+60,p['titulo'],PF7(84),TXT,W-144,1.08)+70
    f=IN(40)
    for i,t in enumerate(p['baloes']):
        ls=quebra(d,t,f,640); w=max(d.textlength(l,font=f) for l in ls)+70; h=len(ls)*54+48
        bx = W-72-w if i%2==0 else 72
        cor = MUSGO if i%2==0 else (255,255,255)
        d.rounded_rectangle((bx,y,bx+w,y+h),34,fill=cor, outline=None if i%2==0 else (230,222,214), width=2)
        yy=y+22
        for l in ls: d.text((bx+35,yy),l,font=f,fill=NEVOA if i%2==0 else TXT); yy+=54
        y+=h+34
    bloco(d,72,y+40,p['sub'],IN(36),LEVE,W-144,1.4)
    rodape(im,False); return im

def m_frase(p):
    esc=p.get('escuro',True); fundo=ESC if esc else NEVOA
    im=Image.new('RGBA',(W,H),fundo+(255,)); d=ImageDraw.Draw(im)
    x=72; fg=PF7(p.get('tamg',200)); ft=PF7(p.get('tam',84)); fs=IN(38)
    h=44+(len(quebra(d,p['grande'],fg,W-144))*fg.size+10 if p.get('grande') else 0)
    h+=len(quebra(d,p['titulo'],ft,W-144))*round(ft.size*1.1)+30+len(quebra(d,p['sub'],fs,W-144))*round(38*1.45)
    y=max(100,(H-190-h)//2)
    y=kicker(d,x,y,p['kicker'],(176,204,182) if esc else MUSGO)
    if p.get('grande'):
        y=bloco(d,x,y,p['grande'],fg,(176,204,182) if esc else MUSGO,W-144,1.0)+10
    y=bloco(d,x,y,p['titulo'],ft,NEVOA if esc else TXT,W-144,1.1)+30
    bloco(d,x,y,p['sub'],fs,(205,214,206) if esc else LEVE,W-144,1.45)
    rodape(im,esc); return im

MODELOS={'arte':m_arte,'tela':m_tela,'lista':m_lista,'chat':m_chat,'frase':m_frase}
entrada=sys.argv[1] if len(sys.argv)>1 else os.path.join(BASE,'posts-lancamento.json')
saida=sys.argv[2] if len(sys.argv)>2 else os.path.join(BASE,'saida')
os.makedirs(saida,exist_ok=True)
posts=json.load(open(entrada))
for i,p in enumerate(posts,1):
    im=MODELOS[p['modelo']](p).convert('RGB')
    im.save(os.path.join(saida,f'{i:02d}.jpg'), quality=92)
print(len(posts),'artes')
