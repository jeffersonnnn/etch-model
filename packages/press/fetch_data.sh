#!/bin/sh
# Text and test models for the press. Run on the host, in the data folder.
set -e
H=https://huggingface.co
for m in nickypro/tinyllama-15M vijaymohan/gpt2-tinystories-from-scratch-10m arnir0/Tiny-LLM SimpleStories/SimpleStories-1.25M raincandy-u/TinyStories-656K; do
  d=models/$(basename $m); mkdir -p $d
  for f in config.json tokenizer.json model.safetensors; do [ -s $d/$f ] || curl -sfL -o $d/$f $H/$m/resolve/main/$f || echo "missing $m $f"; done
done
[ -s general.txt ] || python3 - <<'P'
import json,urllib.request,time
out=[]
for o in range(0,3000,100):
    u=f"https://datasets-server.huggingface.co/rows?dataset=HuggingFaceFW%2Ffineweb&config=CC-MAIN-2024-10&split=train&offset={o}&length=100"
    for k in range(4):
        try:
            out+=[r['row']['text'].replace('\n\n','\n') for r in json.load(urllib.request.urlopen(u,timeout=60))['rows']]; break
        except Exception as e: time.sleep(3)
open('general.txt','w').write('\n\n'.join(out)); print(len(out),'documents')
P
ls -laR models | grep -E "^models|tensors|token"; ls -la general.txt
