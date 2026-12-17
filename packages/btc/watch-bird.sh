#!/bin/sh
# tells when the bird job changes on the mainnet server
Q='const {Database}=require("bun:sqlite");const d=new Database("/data/etch.sqlite",{readonly:true});const q=d.query("select id,name,pay_address from quotes where pay_address is not null order by created desc limit 1").get();const e=d.query("select id,status,report from etches order by created desc limit 1").get();const r=e&&JSON.parse(e.report);console.log(JSON.stringify({quote:q,etch:e&&{id:e.id,status:e.status,pieces:r.pieces.map(p=>p.height||p.state),page:r.page&&(r.page.height||r.page.state)}}))'
last=${1:-none}
while :; do now=$(~/dev/december/etch-model/vps.sh "docker exec etch-main bun -e '$Q'" 2>/dev/null); [ -n "$now" ] && [ "$now" != "$last" ] && [ "$now" != '{"quote":null,"etch":null}' ] && { echo "$now"; exit; }; sleep 12; done
