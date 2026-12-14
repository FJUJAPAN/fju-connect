/* FJU JAPAN — economia de tráfego no login (egress do Supabase).
   Cada chamada a auth.getUser() ia ao servidor (/auth/v1/user): eram ~200 mil chamadas.
   Aqui, o cliente compartilhado (globalThis.fjuSupabaseClient) passa a reaproveitar o
   resultado por até 10 minutos enquanto o token for o mesmo. O servidor continua
   validando o token em toda consulta (RLS); login, logout, troca de token e edição
   do usuário limpam o cache na hora. Precisa carregar antes dos módulos da página. */
(function(){
 'use strict';
 var VALIDADE=10*60*1000;
 function instalar(client){
  if(!client||!client.auth||client.__fjuAuthLeve)return client;
  client.__fjuAuthLeve=true;
  var original=client.auth.getUser.bind(client.auth), guardado=null, pendente=null;
  try{client.auth.onAuthStateChange(function(evento){if(evento!=='INITIAL_SESSION'){guardado=null;pendente=null;}});}catch(e){}
  client.auth.getUser=function(jwt){
   if(jwt)return original(jwt);
   return client.auth.getSession().then(function(r){
    var sessao=r&&r.data&&r.data.session;
    if(!sessao)return original();
    var token=sessao.access_token;
    if(guardado&&guardado.token===token&&Date.now()-guardado.quando<VALIDADE)return guardado.resposta;
    if(pendente&&pendente.token===token)return pendente.promessa;
    var promessa=original().then(function(resp){
     if(resp&&!resp.error&&resp.data&&resp.data.user)guardado={token:token,quando:Date.now(),resposta:resp};
     if(pendente&&pendente.promessa===promessa)pendente=null;
     return resp;
    },function(err){pendente=null;throw err;});
    pendente={token:token,promessa:promessa};
    return promessa;
   });
  };
  return client;
 }
 var desc=Object.getOwnPropertyDescriptor(globalThis,'fjuSupabaseClient');
 if(desc&&desc.set)return;
 var atual=instalar(globalThis.fjuSupabaseClient);
 Object.defineProperty(globalThis,'fjuSupabaseClient',{configurable:true,enumerable:true,
  get:function(){return atual;},
  set:function(c){atual=instalar(c);}
 });
})();
