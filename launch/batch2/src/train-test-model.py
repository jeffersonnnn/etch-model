import torch, time, random, os
from tokenizers import ByteLevelBPETokenizer
from transformers import LlamaConfig, LlamaForCausalLM, PreTrainedTokenizerFast
W="/Users/jefferson/dev/december/etch-model/packages/press/work/valid.txt"; torch.set_num_threads(4); torch.manual_seed(1)
S=[x.strip() for x in open(W,encoding="utf8",errors="ignore").read().split("<|endoftext|>") if len(x)>100]
b=ByteLevelBPETokenizer(); b.train_from_iterator(S,vocab_size=1024,special_tokens=["<|end|>"]); tok=PreTrainedTokenizerFast(tokenizer_object=b._tokenizer,bos_token="<|end|>",eos_token="<|end|>")
ids=torch.tensor([i for s in S for i in [0]+tok.encode(s)]); print("tokens",len(ids),flush=True)
c=LlamaConfig(vocab_size=1024,hidden_size=96,intermediate_size=256,num_hidden_layers=4,num_attention_heads=4,max_position_embeddings=256,tie_word_embeddings=True,bos_token_id=0,eos_token_id=0)
m=LlamaForCausalLM(c); print("params",m.num_parameters(),flush=True); N=2600; o=torch.optim.AdamW(m.parameters(),lr=3e-3,weight_decay=.01); sc=torch.optim.lr_scheduler.OneCycleLR(o,3e-3,total_steps=N); t=time.time()
for k in range(N):
    j=torch.randint(0,len(ids)-129,(24,)); x=torch.stack([ids[a:a+128] for a in j]); l=m(input_ids=x,labels=x).loss; o.zero_grad(); l.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(),1); o.step(); sc.step()
    if k%200==0: print(k,round(l.item(),3),round(time.time()-t),flush=True)
    if time.time()-t>420: break
m.save_pretrained("my-model",safe_serialization=True); tok.save_pretrained("my-model"); print(os.listdir("my-model"))
print(tok.decode(m.generate(torch.tensor([[0]+tok.encode("Once upon a time")]),max_new_tokens=80,do_sample=True,temperature=.7)[0]))
