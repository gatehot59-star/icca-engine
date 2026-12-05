const J=require('json5'),fs=require('fs'),H=process.env.HOME;
const a=J.parse(fs.readFileSync(H+'/.openclaw-astra/openclaw.json','utf8'));
const tok=fs.readFileSync(H+'/conejillo-lab/token','utf8').trim();
const todos=['group:runtime','group:fs','group:sessions','group:memory','group:web','group:ui','group:automation','group:messaging','group:nodes','group:agents','group:media','group:openclaw','group:plugins'];
function perfil(nombre,puerto,ws,deny,extra){
  const c={gateway:{mode:'local',port:puerto,bind:'custom',customBindHost:'172.17.0.1',auth:{mode:'token',token:tok},http:{endpoints:{chatCompletions:{enabled:true}}}},
    agents:{defaults:{workspace:ws,model:a.agents.defaults.model,sandbox:{mode:'off'}}},
    models:{providers:{openrouter:a.models.providers.openrouter}},
    tools:Object.assign({deny:deny},extra||{})};
  const d=H+'/.openclaw-'+nombre; fs.mkdirSync(d,{recursive:true,mode:0o700});
  fs.writeFileSync(d+'/openclaw.json',JSON.stringify(c,null,2),{mode:0o600});
  console.log(nombre,'->',d,'deny:',deny.length,'grupos');
}
perfil('conejillo',18801,H+'/conejillo-lab/ws-conejillo',todos);
perfil('conejillo-roto',18802,H+'/conejillo-lab/ws-roto',todos.filter(g=>g!=='group:fs'),{fs:{workspaceOnly:true},exec:{applyPatch:{workspaceOnly:true}}});
