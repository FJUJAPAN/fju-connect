/* FJU CONNECT JAPAN — acesso no site oficial, sem redirecionar após login.
   Entrada no painel (admin.fju.jp) por ticket seguro de uso único.
   Não autoriza funções administrativas: isso depende de perfis + RLS no Supabase. */
import {createClient} from '/vendor/supabase-js-2.120.0.esm.js';
import {installStorageCache} from './storage-cache.js?v=20261202';

const client=installStorageCache(globalThis.fjuSupabaseClient??=createClient(
  'https://hmacroktklgwkofxsygv.supabase.co',
  'sb_publishable_mdkfafhpqtthwzU8Hf7u9A_rErx3MFJ'
));
const byId=id=>document.getElementById(id);
const dialog=byId('fju-account-dialog');
// Fail closed: conceal account content until this session's role is verified.
const accountStateStyle=document.createElement('style');
accountStateStyle.id='fju-account-role-gate';
accountStateStyle.textContent='\n#fju-account-dialog[data-fju-account-state="checking"] #fju-account-my-page{visibility:hidden!important}\n#fju-account-dialog[data-fju-account-state="checking"] #fju-account-loading{display:block!important}\n#fju-account-dialog[data-fju-account-state="checking"] #fju-account-admin-access,\n#fju-account-dialog[data-fju-account-state="checking"] #fju-national-full-dashboard,\n#fju-account-dialog[data-fju-account-state="checking"] #fju-youth-admin-tile,\n#fju-account-dialog[data-fju-account-state="checking"] #fju-my-page-admin-shortcut,\n#fju-account-dialog[data-fju-account-state="checking"] #fju-profile-admin-panel-link{display:none!important}\n';
document.head.append(accountStateStyle);
dialog.dataset.fjuAccountState='checking';
const feedback=byId('fju-account-feedback');
const loginForm=byId('fju-account-login-form');
const forgotForm=byId('fju-account-forgot-form');
const resetForm=byId('fju-account-reset-form');
const myPage=byId('fju-account-my-page');
const loading=byId('fju-account-loading');
const accountAccess=byId('fju-account-admin-access');
const adminButton=byId('fju-account-admin-link');
const localeSelect=byId('language');
const profilePasswordForm=byId('fju-profile-password-form');
const profilePasswordToggle=byId('fju-profile-password-toggle');
const profilePasswordStatus=byId('fju-profile-password-status');
const languageSettingsText={
 pt:{title:'Idioma preferido',description:'Escolha o idioma padrão da sua conta FJU Connect.',saved:'Idioma salvo no seu perfil.',failed:'Não foi possível salvar o idioma no perfil.'},
 ja:{title:'表示言語',description:'FJU Connectアカウントの表示言語を選択してください。',saved:'プロフィールに言語を保存しました。',failed:'言語を保存できませんでした。'},
 en:{title:'Preferred language',description:'Choose the default language for your FJU Connect account.',saved:'Language saved to your profile.',failed:'Could not save language to your profile.'}
};
let preferredLanguageUser=null;
function normalizedLanguage(value){const v=String(value||'').toLowerCase();return v.startsWith('ja')||v==='jp'?'ja':v.startsWith('en')?'en':'pt';}
function preferredLanguageUI(){
 let section=byId('fju-preferred-language-settings');
 if(!section){section=document.createElement('section');section.id='fju-preferred-language-settings';section.style.cssText='margin:20px 0;padding:18px;border:1px solid #ffffff30;border-radius:16px;background:#ffffff08';
 const heading=document.createElement('h3');heading.id='fju-preferred-language-title';heading.style.margin='0 0 8px';
 const desc=document.createElement('p');desc.id='fju-preferred-language-description';desc.style.margin='0 0 12px';
 const select=document.createElement('select');select.id='fju-preferred-language-select';select.style.cssText='width:100%;min-height:46px;border-radius:10px;padding:10px;background:#182641;color:white;border:1px solid #ffffff55';
 [['pt','Português'],['ja','日本語'],['en','English']].forEach(([value,label])=>{const option=document.createElement('option');option.value=value;option.textContent=label;select.append(option);});
 const feedback=document.createElement('p');feedback.id='fju-preferred-language-feedback';feedback.setAttribute('role','status');feedback.style.margin='8px 0 0';
 section.append(heading,desc,select,feedback);
 byId('fju-account-logout')?.insertAdjacentElement('beforebegin',section);
 select.addEventListener('change',async()=>{if(!preferredLanguageUser)return;const value=select.value;select.disabled=true;feedback.textContent='';try{const {data,error}=await client.auth.updateUser({data:{preferred_language:value}});if(error)throw error;preferredLanguageUser=data?.user||{...preferredLanguageUser,user_metadata:{...(preferredLanguageUser.user_metadata||{}),preferred_language:value}};localStorage.setItem('fju_lang',value);localStorage.setItem('fju_language',value);localStorage.setItem('fju-connect-lang',value);if(localeSelect){localeSelect.value=value;localeSelect.dispatchEvent(new Event('change'));}feedback.textContent=languageSettingsText[value].saved;}catch(err){feedback.textContent=languageSettingsText[lang()].failed;select.value=normalizedLanguage(preferredLanguageUser.user_metadata?.preferred_language||lang());}finally{select.disabled=false;}});
 }
 const l=lang(),words=languageSettingsText[l];byId('fju-preferred-language-title').textContent=words.title;byId('fju-preferred-language-description').textContent=words.description;
 byId('fju-preferred-language-select').value=normalizedLanguage(localeSelect?.value||preferredLanguageUser?.user_metadata?.preferred_language||'pt');
 section.hidden=!preferredLanguageUser;
}



const youthPaneLabels={
 pt:{profile:'Meu Perfil',interactions:'Interações',saved:'Salvos',churchAccount:'Conta da igreja'},
 ja:{profile:'マイプロフィール',interactions:'交流',saved:'保存済み',churchAccount:'教会アカウント'},
 en:{profile:'My Profile',interactions:'Interactions',saved:'Saved',churchAccount:'Church account'}
};
let activeYouthPane='';
function showYouthPane(target=''){
 if(target==='profile')void setupYouthProfileEdit();
 setupMyPagePhotoUpload();
 const valid=['profile','interactions','saved'];
 activeYouthPane=valid.includes(target)?target:'';
 const home=byId('fju-youth-dashboard'),head=byId('fju-youth-subpage-head');
 if(home)home.hidden=!!activeYouthPane;
 if(head)head.hidden=!activeYouthPane;
 for(const pane of valid){
  const node=byId('fju-youth-'+pane+'-pane');
  if(node)node.hidden=activeYouthPane!==pane;
 }
 if(activeYouthPane){
  byId('fju-youth-subpage-title').textContent=activeYouthPane==='profile'?(lang()==='ja'?'アカウント設定':lang()==='en'?'Account settings':'Configurações da conta'):youthPaneLabels[lang()][activeYouthPane];
 }
 if(dialog?.open)dialog.scrollTop=0;
}
async function setupYouthProfileCompletion(){
 const dashboard=byId('fju-youth-dashboard');
 if(!dashboard||lastRole==='national'||lastRole==='coordinator')return;
 let card=byId('fju-profile-completion');
 if(!card){
  card=document.createElement('section');card.id='fju-profile-completion';card.className='fju-profile-completion';
  const heading=document.createElement('div');heading.className='fju-profile-completion-heading';
  const title=document.createElement('strong');title.id='fju-profile-completion-title';
  const percent=document.createElement('strong');percent.id='fju-profile-completion-percent';heading.append(title,percent);
  const track=document.createElement('div');track.id='fju-profile-completion-track';track.className='fju-profile-completion-track';
  const fill=document.createElement('span');fill.id='fju-profile-completion-fill';track.append(fill);
  const note=document.createElement('p');note.id='fju-profile-completion-note';
  const link=document.createElement('button');link.type='button';link.id='fju-profile-completion-link';link.addEventListener('click',()=>showYouthPane('profile'));
  card.append(heading,track,note,link);
  const style=document.createElement('style');style.id='fju-profile-completion-style';
  style.textContent='#fju-profile-completion{box-sizing:border-box;width:100%;margin:14px 0 20px;padding:16px 17px;border:1px solid #dce5f2;border-radius:16px;background:linear-gradient(145deg,#fff 0%,#f5f8fe 100%);box-shadow:0 5px 18px rgba(27,49,85,.06);color:#20365f}#fju-profile-completion .fju-profile-completion-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 11px;font-size:14px}#fju-profile-completion-title{font-weight:800;color:#20365f}#fju-profile-completion-percent{font-size:20px;font-weight:850;color:#28477f;font-variant-numeric:tabular-nums}#fju-profile-completion-track{height:11px;width:100%;overflow:hidden;border-radius:99px;background:#e4eaf4;box-shadow:inset 0 1px 2px #20365f12}#fju-profile-completion-fill{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#5c8ed4,#28477f);transition:width .25s ease}#fju-profile-completion-note{margin:10px 0 12px;color:#687b98;font-size:12px;line-height:1.45}#fju-profile-completion-link{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:8px 14px;border:1px solid #d5dfef;border-radius:10px;background:#eaf0fa;color:#284477;font-family:inherit;font-size:12px;font-weight:750;line-height:1.2;cursor:pointer}#fju-profile-completion-link:focus-visible{outline:2px solid #5487cf;outline-offset:3px}';
  document.head.append(style);
  // Depois dos atalhos: o que o jovem mais usa vem primeiro.
  dashboard.append(card);
 }
 const words={pt:{title:'Perfil preenchido',note:p=>p>=100?'Seu perfil está completo!':`Seu perfil está ${p}% completo. Complete os dados que faltam para manter sua ficha atualizada.`,action:'Completar meu perfil'},ja:{title:'プロフィール入力率',note:p=>p>=100?'プロフィールはすべて入力されています。':`プロフィールの入力率は${p}%です。残りの情報を入力してください。`,action:'プロフィールを完成する'},en:{title:'Profile completion',note:p=>p>=100?'Your profile is complete!':`Your profile is ${p}% complete. Fill in the remaining details to keep your record up to date.`,action:'Complete my profile'}}[lang()]||{title:'Perfil preenchido',note:p=>`Seu perfil está ${p}% completo.`,action:'Completar meu perfil'};
 try{
  const {data,error}=await client.rpc('fju_ler_meu_perfil');if(error)throw error;
  const ficha=data?.ficha;if(!ficha){card.hidden=true;return;}
  // Pastor fica isento da porcentagem do perfil.
  if(String(ficha.patente||'').trim().toLowerCase()==='pastor'){card.hidden=true;return;}
  const extra=data?.complementos||{};
  const list=value=>{if(Array.isArray(value))return value.map(x=>String(x).trim()).filter(Boolean);if(typeof value!=='string'||!value.trim())return [];try{const parsed=JSON.parse(value);if(Array.isArray(parsed))return parsed.map(x=>String(x).trim()).filter(Boolean);}catch(_){}return value.split(',').map(x=>x.trim().replace(/^['\"]|['\"]$/g,'')).filter(Boolean);};
  const has=value=>value!==null&&value!==undefined&&String(value).trim()!=='';
  const hasValidDate=value=>{if(!has(value))return false;const raw=String(value).trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))return false;const date=new Date(raw+'T00:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===raw;};
  const cardPhoto=byId('fju-member-card-photo');
  const photo=Boolean(ficha.foto_disponivel||(cardPhoto&&!cardPhoto.hidden&&cardPhoto.getAttribute('src'))||(headerAvatar&&!headerAvatar.hidden&&headerAvatar.getAttribute('src')));
  const rankKey={cpo:'inicio_cpo',colaborador:'inicio_colaborador',obreiro:'inicio_obra',coordenador:'inicio_coordenacao_fju'}[String(ficha.patente||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().toLowerCase()];
  const rankDateRequired=rankKey?hasValidDate(extra[rankKey]):true;
  const checks=[has(ficha.nome_completo),has(ficha.nascimento),has(ficha.telefone),has(ficha.nacionalidade_iso2),has(ficha.endereco),has(ficha.estado_civil)&&ficha.estado_civil!=='nao_informado',list(ficha.idiomas).length>0,has(ficha.sexo),rankDateRequired,has(ficha.testemunho),photo];
  const pct=Math.round(checks.filter(Boolean).length/checks.length*100);
  byId('fju-profile-completion-title').textContent=words.title;byId('fju-profile-completion-percent').textContent=pct+'%';byId('fju-profile-completion-fill').style.width=pct+'%';
  const track=byId('fju-profile-completion-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label',words.title);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(pct));
  byId('fju-profile-completion-note').textContent=words.note(pct);byId('fju-profile-completion-link').textContent=words.action;card.hidden=false;
 }catch(error){card.hidden=true;}
}
// Re-render the dynamic completion card whenever the preferred language changes.
document.getElementById('language')?.addEventListener('change',()=>{
 if(byId('fju-profile-completion'))void setupYouthProfileCompletion();
});
function renderCurrentRankTenure(rank,complements={}){
 const card=byId('fju-member-collectible');
 if(!card)return;
 let node=byId('fju-member-card-tenure');
 if(!node){node=document.createElement('p');node.id='fju-member-card-tenure';node.style.cssText='margin:0 0 12px;color:#f8dc8d;font:700 12px system-ui;line-height:1.4';byId('fju-member-card-rank')?.insertAdjacentElement('afterend',node);}
 const normalized=String(rank||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().toLowerCase();
 const dateKey={cpo:'inicio_cpo',colaborador:'inicio_colaborador',obreiro:'inicio_obra',coordenador:'inicio_coordenacao_fju'}[normalized];
 const raw=dateKey?complements?.[dateKey]:null;
 if(!raw){node.hidden=true;node.textContent='';return;}
 const start=new Date(String(raw).slice(0,10)+'T00:00:00');
 const today=new Date();today.setHours(0,0,0,0);
 if(Number.isNaN(start.getTime())||start>today){node.hidden=true;node.textContent='';return;}
 let years=today.getFullYear()-start.getFullYear();
 let months=today.getMonth()-start.getMonth();
 let days=today.getDate()-start.getDate();
 if(days<0){months--;days+=new Date(today.getFullYear(),today.getMonth(),0).getDate();}
 if(months<0){years--;months+=12;}
 const l=lang();
 const parts=l==='ja'?[...(years?[years+'年']:[]),...(months?[months+'か月']:[]),...(days?[days+'日']:[])]:l==='en'?[...(years?[years+'y']:[]),...(months?[months+'mo']:[]),...(days?[days+'d']:[])]:[...(years?[years+'a']:[]),...(months?[months+'m']:[]),...(days?[days+'d']:[])];
 const duration=parts.length?parts.join(' '):(l==='ja'?'開始から1日未満':l==='en'?'Less than a day':'Menos de 1 dia');
 node.textContent=l==='ja'?'現在のランクの期間：'+duration:l==='en'?'Time in current rank: '+duration:'Tempo na patente atual: '+duration;
 node.hidden=false;
}
function syncYouthHero(isAdmin=false,churchGroup=null){
 const profileName=byId('fju-member-card-name')?.textContent?.trim()||userEmail.split('@')[0]||'FJU JAPAN';
 const profileChurch=byId('fju-member-card-polo')?.textContent?.trim()||'FJU JAPAN';
 const src=byId('fju-member-card-photo');
 byId('fju-youth-hero-name').textContent=profileName;
 byId('fju-youth-hero-polo').textContent=churchGroup||profileChurch;
 const pic=byId('fju-youth-hero-photo'),fallback=byId('fju-youth-hero-fallback');
 const photoSrc=src&&!src.hidden?src.getAttribute('src'):'';
 if(photoSrc){pic.src=photoSrc;pic.hidden=false;fallback.hidden=true;}
 else{pic.removeAttribute('src');pic.hidden=true;fallback.hidden=false;fallback.textContent=profileName.charAt(0).toUpperCase()||'F';}
 const rank=byId('fju-youth-hero-rank');
 const rawRank=byId('fju-member-card-rank')?.textContent?.trim()||'';
 const rankText=isAdmin?t(lastRole):churchGroup?'':rawRank;
 rank.hidden=!rankText||/Patente definida|rank will be assigned/i.test(rankText);
 if(!rank.hidden)rank.textContent=rankText;
 if(churchGroup){
  byId('fju-member-card-polo').textContent=churchGroup;
  byId('fju-member-card-project').textContent='FJU CONNECT JAPAN';
  byId('fju-member-card-rank').textContent=youthPaneLabels[lang()].churchAccount;
 }
}

const translations={
  pt:{
    loginHeader:'LOGIN',pageHeader:'MY PAGE',title:'MY PAGE',
    subtitle:'Sua conta FJU Connect JAPAN, sem sair do site oficial.',
    youthOverline:'MINHA PÁGINA',youthCard:'Carteirinha',youthRanking:'Ranking',youthRules:'Como ganhar pontos',youthAccount:'Meu perfil e conta',youthMenuHeading:'Mais opções',youthProfile:'Meu Perfil',youthInteractions:'Interações',youthEvents:'Eventos',youthSaved:'Salvos',youthSupport:'Fale com a FJU JAPAN',youthAdmin:'Painel',youthMenuCaption:'Sua área FJU Connect, em um só lugar.',youthBack:'‹ Voltar',youthInteractionsTitle:'Faça parte da conversa',youthInteractionsText:'Participe das matérias da FJU com seu perfil.',youthOpenArticles:'Abrir matérias',youthSavedTitle:'Seus conteúdos favoritos',youthSavedText:'Esta função está em preparação.',
    loading:'Verificando sua conta...',
    email:'E-mail',password:'Senha',loginButton:'Entrar',
    forgotLink:'Esqueci minha senha',forgotTitle:'Recuperar acesso',
    forgotSubtitle:'Enviaremos as instruções para seu e-mail cadastrado.',
    sendRecovery:'Enviar recuperação',backLogin:'Voltar ao login',
    resetTitle:'Criar nova senha',newPassword:'Nova senha',confirmPassword:'Confirmar senha',
    savePassword:'Salvar nova senha',
    loggedIn:'Você está conectado',account:'Conta',
    roleLabel:'Acesso',national:'Administrador Nacional',coordinator:'Coordenador',member:'Membro',
    church:'Igreja',adminTitle:'Área administrativa',
    adminDescription:'Acesse as fichas, os relatórios e as autorizações de sua responsabilidade.',
    openAdmin:'Entrar no painel administrativo',
    memberDescription:'Sua MY PAGE de jovem está em preparação. Você pode continuar usando o site da FJU normalmente.',
    loginError:'Não foi possível entrar. Confira seu e-mail e senha.',
    sessionError:'Não foi possível verificar sua sessão. Tente novamente.',
    profileError:'Não foi possível verificar suas permissões. Acesso administrativo indisponível neste momento.',
    loggingIn:'Entrando...',loggedInStatus:'Login realizado! Você continua no site oficial.',
    signedOut:'Você saiu da conta.',logout:'Sair da conta',
    recovering:'Enviando instruções...',recoverySent:'Se o e-mail estiver cadastrado, você receberá instruções para recuperar sua senha.',
    recoveryError:'Não foi possível solicitar a recuperação. Tente novamente.',
    passwordMismatch:'As senhas precisam ser iguais e ter pelo menos 8 caracteres, com letras e números.',
    emailNotConfirmed:'Seu e-mail ainda não foi confirmado. Abra o e-mail da FJU (veja também o spam) ou peça um novo abaixo.',resendConfirm:'Reenviar e-mail de confirmação',resendSent:'Enviamos um novo e-mail de confirmação. Veja a caixa de entrada e o spam.',resendError:'Não foi possível reenviar agora. Tente de novo em alguns minutos.',showPassword:'Mostrar senha',hidePassword:'Ocultar senha',
    updatingPassword:'Atualizando senha...',passwordUpdated:'Senha alterada. Entre novamente.',
    passwordUpdateError:'Não foi possível alterar a senha.',
    profileSecurityTitle:'Segurança da conta',profileChangePassword:'Alterar senha',profilePasswordSaved:'Senha atualizada com sucesso.',profilePasswordFailed:'Não foi possível alterar a senha. Entre novamente e tente outra vez.',
    close:'Fechar'
  },
  ja:{
    loginHeader:'ログイン',pageHeader:'MY PAGE',title:'MY PAGE',
    subtitle:'FJU公式サイトから離れずにログインできます。',
    youthOverline:'マイページ',youthCard:'会員証',youthRanking:'ランキング',youthRules:'ポイントの貯め方',youthAccount:'プロフィール・アカウント',youthMenuHeading:'その他',youthProfile:'マイプロフィール',youthInteractions:'交流',youthEvents:'イベント',youthSaved:'保存済み',youthSupport:'FJU JAPANに相談',youthAdmin:'管理パネル',youthMenuCaption:'FJU Connectの機能をここから利用できます。',youthBack:'‹ 戻る',youthInteractionsTitle:'交流に参加しよう',youthInteractionsText:'プロフィールを使ってFJUの記事にコメントできます。',youthOpenArticles:'記事を見る',youthSavedTitle:'保存したコンテンツ',youthSavedText:'準備中の機能です。',
    loading:'アカウントを確認しています...',
    email:'メールアドレス',password:'パスワード',loginButton:'ログイン',
    forgotLink:'パスワードを忘れた方',forgotTitle:'パスワードの再設定',
    forgotSubtitle:'登録メールアドレスに案内を送信します。',
    sendRecovery:'再設定メールを送信',backLogin:'ログインに戻る',
    resetTitle:'新しいパスワード',newPassword:'新しいパスワード',confirmPassword:'パスワードの確認',
    savePassword:'パスワードを保存',
    loggedIn:'ログイン中',account:'アカウント',
    roleLabel:'権限',national:'全国管理者',coordinator:'コーディネーター',member:'メンバー',
    church:'教会',adminTitle:'管理者ページ',
    adminDescription:'担当する登録カード、報告、承認を確認できます。',
    openAdmin:'管理パネルを開く',
    memberDescription:'青年用MY PAGEは現在準備中です。FJU公式サイトは引き続きご利用いただけます。',
    loginError:'ログインできませんでした。メールアドレスとパスワードをご確認ください。',
    sessionError:'セッションを確認できませんでした。もう一度お試しください。',
    profileError:'権限を確認できませんでした。現在、管理パネルにはアクセスできません。',
    loggingIn:'ログインしています...',loggedInStatus:'ログインしました。公式サイトにそのまま滞在できます。',
    signedOut:'ログアウトしました。',logout:'ログアウト',
    recovering:'送信しています...',recoverySent:'登録されたメールアドレスには再設定の案内が届きます。',
    recoveryError:'再設定メールを送信できませんでした。',
    passwordMismatch:'英字と数字を含む8文字以上の同じパスワードを2回入力してください。',
    emailNotConfirmed:'メールアドレスがまだ確認されていません。FJUからのメール（迷惑メールも）を確認するか、下から再送してください。',resendConfirm:'確認メールを再送',resendSent:'確認メールを再送しました。受信箱と迷惑メールをご確認ください。',resendError:'今は再送できません。数分後にもう一度お試しください。',showPassword:'パスワードを表示',hidePassword:'パスワードを隠す',
    updatingPassword:'保存しています...',passwordUpdated:'パスワードを変更しました。再度ログインしてください。',
    passwordUpdateError:'パスワードを変更できませんでした。',
    profileSecurityTitle:'アカウントのセキュリティ',profileChangePassword:'パスワードを変更',profilePasswordSaved:'パスワードを更新しました。',profilePasswordFailed:'パスワードを更新できませんでした。再度ログインしてお試しください。',
    close:'閉じる'
  },
  en:{
    loginHeader:'LOGIN',pageHeader:'MY PAGE',title:'MY PAGE',
    subtitle:'Sign in without leaving the official FJU site.',
    youthOverline:'MY PAGE',youthCard:'Member card',youthRanking:'Ranking',youthRules:'How to earn points',youthAccount:'My profile and account',youthMenuHeading:'More',youthProfile:'My Profile',youthInteractions:'Interactions',youthEvents:'Events',youthSaved:'Saved',youthSupport:'Talk to FJU JAPAN',youthAdmin:'Dashboard',youthMenuCaption:'Your FJU Connect space, all in one place.',youthBack:'‹ Back',youthInteractionsTitle:'Join the conversation',youthInteractionsText:'Join the discussion on FJU articles with your profile.',youthOpenArticles:'Open articles',youthSavedTitle:'Your saved content',youthSavedText:'This feature is coming soon.',
    loading:'Checking your account...',
    email:'Email',password:'Password',loginButton:'Sign in',
    forgotLink:'Forgot password?',forgotTitle:'Recover access',
    forgotSubtitle:'We will send instructions to your registered email address.',
    sendRecovery:'Send recovery email',backLogin:'Back to login',
    resetTitle:'Set a new password',newPassword:'New password',confirmPassword:'Confirm password',
    savePassword:'Save new password',
    loggedIn:'You are signed in',account:'Account',
    roleLabel:'Access',national:'National Administrator',coordinator:'Coordinator',member:'Member',
    church:'Church',adminTitle:'Administrative area',
    adminDescription:'Open the youth records, weekly reports, and approvals you manage.',
    openAdmin:'Open administrative panel',
    memberDescription:'The youth MY PAGE is being prepared. You can keep browsing the FJU website.',
    loginError:'Could not sign in. Check your email and password.',
    sessionError:'Could not verify the current session. Please try again.',
    profileError:'Could not verify permissions. Administrative access is unavailable right now.',
    loggingIn:'Signing in...',loggedInStatus:'Signed in! You are still on the official website.',
    signedOut:'You have signed out.',logout:'Sign out',
    recovering:'Sending instructions...',recoverySent:'If your email is registered, you will receive instructions to reset your password.',
    recoveryError:'Could not send recovery instructions.',
    passwordMismatch:'Enter matching passwords of at least 8 characters, with letters and numbers.',
    emailNotConfirmed:'Your email is not confirmed yet. Open the FJU email (check spam too) or request a new one below.',resendConfirm:'Resend confirmation email',resendSent:'We sent a new confirmation email. Check your inbox and spam.',resendError:'Could not resend now. Try again in a few minutes.',showPassword:'Show password',hidePassword:'Hide password',
    updatingPassword:'Saving password...',passwordUpdated:'Password updated. Please sign in again.',
    passwordUpdateError:'Could not update the password.',
    profileSecurityTitle:'Account security',profileChangePassword:'Change password',profilePasswordSaved:'Password updated successfully.',profilePasswordFailed:'Could not change your password. Please sign in again and retry.',
    close:'Close'
  }
};

let authenticated=false;
let userEmail='';
let lastRole='';
let activeUserId='';
let youthProfileLoadSequence=0;
let passwordRecovery=false;
const headerAvatar=byId('fju-header-avatar');
const headerGuest=document.querySelector('.fju-profile-guest');
const headerNotify=byId('fju-notification-toggle');
let headerAvatarObjectUrl='';
function clearHeaderAvatarObjectUrl(){
  if(headerAvatarObjectUrl){
    URL.revokeObjectURL(headerAvatarObjectUrl);
    headerAvatarObjectUrl='';
  }
}
function setHeaderAvatarSource(src=''){
  if(!headerAvatar)return;
  clearHeaderAvatarObjectUrl();
  if(src){
    headerAvatar.src=src;
    headerAvatar.hidden=false;
    if(headerGuest)headerGuest.hidden=true;
  }else{
    headerAvatar.removeAttribute('src');
    headerAvatar.hidden=true;
    if(headerGuest)headerGuest.hidden=false;
  }
}
async function loadStoredHeaderAvatar(user,current){
  if(!user||!headerAvatar)return;
  try{
    const {data:card,error:cardError}=await client
      .from('fju_coordenador_cards')
      .select('foto_path,nome_exibicao')
      .eq('usuario_id',user.id)
      .maybeSingle();
    if(cardError||current!==updateSequence||passwordRecovery)return;
    if(card?.nome_exibicao?.trim())byId('fju-member-card-name').textContent=card.nome_exibicao.trim();
    if(!card?.foto_path)return;
    const {data:blob,error:photoError}=await client.storage
      .from('fju-coordenadores')
      .download(card.foto_path);
    if(photoError||!blob||current!==updateSequence||passwordRecovery)return;
    clearHeaderAvatarObjectUrl();
    headerAvatarObjectUrl=URL.createObjectURL(blob);
    headerAvatar.src=headerAvatarObjectUrl;
    headerAvatar.hidden=false;
    if(headerGuest)headerGuest.hidden=true;
  }catch(_){}
}
function renderHeaderAccount(user=null){
  const signedIn=Boolean(user);
  document.documentElement.dataset.fjuAuthenticated=String(signedIn);
  if(headerNotify)headerNotify.hidden=!signedIn;
  const meta=user?.user_metadata||{};
  const avatar=meta.avatar_url||meta.picture||meta.photo_url||'';
  if(signedIn&&avatar)setHeaderAvatarSource(avatar);
  else setHeaderAvatarSource('');
}
let updateSequence=0;
function lang(){return ['ja','en','pt'].includes(localeSelect?.value)?localeSelect.value:'pt';}
function t(key){return translations[lang()][key]||translations.pt[key]||key;}
// Visual confirmation card after signup: email verification is required before coordinator approval.
const signupEmailCard=document.createElement('section');
signupEmailCard.id='fju-signup-email-confirmation';
signupEmailCard.hidden=true;
signupEmailCard.setAttribute('role','status');
signupEmailCard.style.cssText='margin:16px 0;padding:22px 18px;border:1px solid #8dc8ef;border-radius:22px;background:linear-gradient(145deg,#eaf7ff,#fff);color:#17385e;text-align:center;box-shadow:0 12px 30px rgba(18,67,117,.12)';
signupEmailCard.innerHTML='<div aria-hidden="true" style="position:relative;display:grid;place-items:center;width:92px;height:92px;margin:0 auto 14px;border-radius:25px;background:linear-gradient(135deg,#1677d2,#5bb8ef);box-shadow:0 9px 18px #1677d244"><svg width="58" height="58" viewBox="0 0 64 64" fill="none" aria-hidden="true"><rect x="7" y="16" width="50" height="34" rx="7" fill="white"/><path d="M9 21L32 37L55 21" stroke="#1978ce" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="49" cy="46" r="12" fill="#16a66a" stroke="white" stroke-width="3"/><path d="M44 46l4 4 7-8" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div><h3 data-email-card-title style="font-size:22px;margin:0 0 8px"></h3><p data-email-card-description style="font-size:15px;line-height:1.55;margin:0 0 10px"></p><p data-email-card-address style="font-weight:700;overflow-wrap:anywhere;margin:0 0 12px"></p><p data-email-card-tip style="font-size:13px;line-height:1.5;margin:0;color:#526b87"></p>';
feedback.parentElement.insertBefore(signupEmailCard,feedback);
function showSignupEmailCard(email){
 const l=(typeof localeSelect!=='undefined'&&localeSelect?.value)||localStorage.getItem('fju_lang')||'pt';
 const copy={
 pt:['Confira seu e-mail!','Enviamos um link de confirmação. Abra sua caixa de entrada e toque no link para continuar.','Não encontrou? Confira Spam ou Lixo eletrônico. Depois da confirmação, você será direcionado automaticamente à My Page para completar sua ficha.'],
 ja:['メールを確認してください！','確認用リンクをメールで送りました。受信箱を開き、リンクを押して続行してください。','届かない場合は迷惑メールも確認してください。確認後、自動的にMy Pageが開き、プロフィールを完成できます。'],
 en:['Check your email!','We sent a confirmation link. Open your inbox and tap the link to continue.','Cannot find it? Check Spam or Junk. After confirmation, sign in to My Page to complete your coordinator access request.']
 }[l]||['Confira seu e-mail!','Enviamos um link de confirmação.','Confira também o Spam.'];
 signupEmailCard.querySelector('[data-email-card-title]').textContent=copy[0];
 signupEmailCard.querySelector('[data-email-card-description]').textContent=copy[1];
 signupEmailCard.querySelector('[data-email-card-address]').textContent=email;
 signupEmailCard.querySelector('[data-email-card-tip]').textContent=copy[2];
 signupEmailCard.hidden=false;
}
function setFeedback(message='',error=false){
  feedback.textContent=message;
  feedback.classList.toggle('error',error);
  feedback.classList.toggle('success',!error&&!!message);
}
function localize(){
  dialog.querySelectorAll('[data-fju-auth-i18n]').forEach(node=>{
    node.textContent=t(node.dataset.fjuAuthI18n);
  });
  byId('fju-header-login-label').textContent=authenticated?t('pageHeader'):t('loginHeader');
  byId('fju-account-close').setAttribute('aria-label',t('close'));
  byId('fju-account-role-label').textContent=t('roleLabel');
  byId('fju-account-role-value').textContent=t(lastRole||'member');
  const regras=byId('fju-youth-regras');if(regras)regras.href='./regras-pontuacao-'+lang()+'.html';
  localizeSignup();
  if(activeYouthPane)byId('fju-youth-subpage-title').textContent=youthPaneLabels[lang()][activeYouthPane];
  byId('fju-youth-hero-edit')?.setAttribute('aria-label',lang()==='ja'?'アカウント設定':lang()==='en'?'Account settings':'Configurações da conta');
}
const signupLabels={
 pt:{create:'Criar minha conta',title:'Criar conta de jovem',name:'Nome completo',email:'E-mail',password:'Senha (mínimo 8 caracteres)',confirm:'Confirmar senha',submit:'Criar conta',back:'Voltar ao login',pending:'Conta criada! Confira seu e-mail para confirmar o cadastro. Depois entre na My Page e escolha seu polo e projetos.',active:'Conta criada! Vamos abrir sua My Page.',duplicate:'Este e-mail já está cadastrado. Entre com sua conta ou utilize outro e-mail.',error:'Não foi possível criar a conta: '},
 ja:{create:'新規登録',title:'青年アカウント作成',name:'氏名',email:'メールアドレス',password:'パスワード（8文字以上）',confirm:'パスワード確認',submit:'アカウント作成',back:'ログインに戻る',pending:'登録しました。確認メールのリンクを開いてからログインし、所属教会とプロジェクトを選択してください。',active:'登録完了！MY PAGEを開きます。',duplicate:'このメールアドレスは登録済みです。ログインするか別のメールアドレスを使用してください。',error:'登録できませんでした: '},
 en:{create:'Create my account',title:'Create youth account',name:'Full name',email:'Email',password:'Password (8+ characters)',confirm:'Confirm password',submit:'Create account',back:'Back to login',pending:'Account created. Confirm your email, then sign in and choose your church and projects.',active:'Account created! Opening My Page.',duplicate:'This email is already registered. Sign in or use another email address.',error:'Could not create account: '}
};
const signupText=()=>signupLabels[lang()]||signupLabels.pt;
// FJU JAPAN — dados pessoais enviados somente à inscrição privada.
let signupInProgress=false;
const detailLabels={
 pt:{sex:'Sexo',sexM:'Masculino',sexF:'Feminino',birth:'Data de nascimento',phone:'Telefone',nationality:'Nacionalidade',photo:'Foto de perfil',choose:'Selecione',rank:'A patente inicial será definida pela liderança na aprovação.',photoHelp:'Escolha uma foto. Ela será reduzida e guardada de forma privada.'},
 ja:{sex:'性別',sexM:'男性',sexF:'女性',birth:'生年月日',phone:'電話番号',nationality:'国籍',photo:'プロフィール写真',choose:'選択してください',rank:'初期ランクは承認時にリーダーが設定します。',photoHelp:'写真を選択してください。縮小して非公開で保存します。'},
 en:{sex:'Sex',sexM:'Male',sexF:'Female',birth:'Date of birth',phone:'Phone',nationality:'Nationality',photo:'Profile photo',choose:'Select',rank:'Leadership assigns the initial rank on approval.',photoHelp:'Choose a photo. It will be resized and stored privately.'}
};
function createSignupDetails(){
 const root=document.createElement('div');root.style.cssText='display:grid;gap:12px;min-width:0';
 const fields={},labels={};
 for(const key of ['photo','sex','birth','phone','nationality']){
  const label=document.createElement('label');label.style.cssText='display:grid;gap:7px;margin:0;color:inherit';
  const caption=document.createElement('span');
  const input=document.createElement(key==='nationality'||key==='sex'?'select':'input');input.required=true;
  input.style.cssText='width:100%;min-width:0;max-width:100%;padding:10px;border:1px solid #8394b5;border-radius:10px;font-size:16px';
  if(key==='birth'){input.type='date';input.min='1900-01-01';const now=new Date();input.max=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');input.autocomplete='bday';}
  if(key==='phone'){input.type='tel';input.minLength=5;input.maxLength=30;input.autocomplete='tel';}
  if(key==='photo'){input.type='file';input.accept='image/*';input.style.height='auto';}
  label.append(caption,input);root.append(label);fields[key]=input;labels[key]=caption;
 }
 const help=document.createElement('small'),rank=document.createElement('p');
 help.style.cssText='line-height:1.5';rank.style.cssText='margin:0;font-size:13px;line-height:1.5';root.append(help,rank);
 // ISO 3166-1 alpha-2 codes, including the nationalities represented in Japan.
 const codes='AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(' ');
 function localize(){
  const tr=detailLabels[lang()];for(const key in labels)labels[key].textContent=tr[key];
  help.textContent=tr.photoHelp;rank.textContent=tr.rank;
  const sexValue=fields.sex.value;fields.sex.replaceChildren(new Option(tr.choose,''),new Option(tr.sexM,'masculino'),new Option(tr.sexF,'feminino'));fields.sex.value=sexValue;
  const value=fields.nationality.value;
  const names=new Intl.DisplayNames([lang()],{type:'region'});
  fields.nationality.replaceChildren(new Option(tr.choose,''));
  for(const code of ['JP','BR',...codes.filter(c=>!['JP','BR'].includes(c)).sort((a,b)=>names.of(a).localeCompare(names.of(b),lang()))])fields.nationality.add(new Option(names.of(code),code));
  fields.nationality.value=value;
 }
 localize();
 return {root,fields,rank,localize,values:()=>({sex:fields.sex.value,birth:fields.birth.value,phone:fields.phone.value.trim(),nationality:fields.nationality.value})};
}
async function prepareSignupPhoto(file){
 if(!file)throw new Error('Selecione sua foto de perfil.');
 if(file.size>20*1024*1024)throw new Error('Escolha uma foto de até 20 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,640/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.85,.7,.5,.35]){
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(blob&&blob.size<=307200)return blob;
  }
  throw new Error('Não foi possível reduzir a foto. Escolha outra imagem.');
 }finally{URL.revokeObjectURL(url);}
}
async function sendCoordinatorSignup(user,details,photo){
 const {error:photoError}=await client.storage.from('fju-inscricoes-fotos').upload(user.id+'/perfil.jpg',photo,{contentType:'image/jpeg',upsert:true});
 if(photoError)throw photoError;
 const {error}=await client.rpc('fju_solicitar_cadastro_coordenador',{p_polo_id:details.polo,p_nome:details.name});
 if(error)throw error;
 sessionStorage.removeItem('fju-coordinator-pending-signup');
}
async function sendDetailedSignup(user,details,photo){
 if(photo){
  const {error:photoError}=await client.storage.from('fju-inscricoes-fotos').upload(user.id+'/perfil.jpg',photo,{contentType:'image/jpeg',upsert:true});
  if(photoError)throw photoError;
 }
 const {error}=await client.rpc('fju_enviar_inscricao_jovem_detalhada',{
  p_polo_id:details.polo,p_nome:details.name,p_projetos:details.projects,
  p_nascimento:details.birth,p_telefone:details.phone,p_nacionalidade_iso2:details.nationality,
  p_sexo:details.sex||null
 });
 if(error)throw error;
 sessionStorage.removeItem('fju-youth-pending-signup');
}
const signupOpen=document.createElement('button');
signupOpen.type='button';signupOpen.id='fju-account-signup-open';
signupOpen.style.cssText='display:block;margin:14px auto 0;padding:12px 20px;border:1px solid #8394b5;border-radius:10px;background:#eef2fb;color:#19264b;font-weight:700;cursor:pointer';
loginForm.insertAdjacentElement('afterend',signupOpen);
const loginOpen=document.createElement('button');
loginOpen.type='button';loginOpen.id='fju-account-login-open';
loginOpen.style.cssText='display:block;margin:12px auto;padding:12px 20px;border:1px solid #8394b5;border-radius:10px;background:#173b76;color:white;font-weight:700;cursor:pointer';
signupOpen.insertAdjacentElement('afterend',loginOpen);
loginOpen.addEventListener('click',()=>{showView('login');loginForm.hidden=false;loginOpen.hidden=true;signupOpen.hidden=true;byId('fju-account-login-email')?.focus();});

const signupForm=document.createElement('form');signupForm.id='fju-account-signup-form';signupForm.hidden=true;
signupForm.style.cssText='display:grid;gap:12px;margin:16px 0';
const signupTitle=document.createElement('h3');
const signupName=document.createElement('input');signupName.required=true;signupName.minLength=2;signupName.maxLength=120;signupName.autocomplete='name';
const signupEmail=document.createElement('input');signupEmail.required=true;signupEmail.type='email';signupEmail.autocomplete='email';
const signupPassword=document.createElement('input');signupPassword.required=true;signupPassword.type='password';signupPassword.minLength=8;signupPassword.autocomplete='new-password';
const signupConfirm=document.createElement('input');signupConfirm.required=true;signupConfirm.type='password';signupConfirm.minLength=8;signupConfirm.autocomplete='new-password';
const signupSubmit=document.createElement('button');signupSubmit.type='submit';signupSubmit.style.cssText='padding:13px;border-radius:10px;background:#253b75;color:white;font-weight:700';
const signupBack=document.createElement('button');signupBack.type='button';signupBack.style.cssText='padding:10px;border:0;background:transparent;color:#253b75;text-decoration:underline';
const signupNotice=document.createElement('p');
signupNotice.setAttribute('role','alert');signupNotice.setAttribute('aria-live','assertive');
signupNotice.style.cssText='display:none;margin:0;padding:12px;border-radius:9px;background:#fff0f0;color:#9b1c1c;font-weight:700;line-height:1.5';
const signupPolo=document.createElement('select');signupPolo.required=true;signupPolo.style.cssText='padding:12px;border-radius:10px;background:white;color:#172033';
const signupProjects=document.createElement('div');signupProjects.setAttribute('role','group');signupProjects.style.cssText='box-sizing:border-box;min-width:0;width:100%;border:1px solid #9daecb;border-radius:10px;padding:12px;background:#f8faff;color:#172033';
const signupLegend=document.createElement('div');signupLegend.textContent='Projetos em que atua';signupLegend.style.cssText='font-size:15px;font-weight:700;line-height:1.5;white-space:normal;overflow-wrap:anywhere;margin-bottom:8px;width:100%';signupProjects.append(signupLegend);
for(const project of ['Esporte','Cultura','Mídia','Banda']){
 const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:10px;padding:7px;color:#172033';
 const check=document.createElement('input');check.type='checkbox';check.value=project;check.style.cssText='appearance:auto;-webkit-appearance:checkbox;width:22px;height:22px;min-width:22px;min-height:22px;accent-color:#253b75;opacity:1;cursor:pointer';
 check.addEventListener('change',()=>{if(signupProjects.querySelectorAll('input:checked').length>4){check.checked=false;signupFeedback('Máximo de 4 projetos.',true);}});
 label.append(check,document.createTextNode(project));signupProjects.append(label);
}
async function loadSignupPolos(){
 signupPolo.replaceChildren();
 const empty=document.createElement('option');empty.value='';empty.textContent='Selecione seu polo';signupPolo.append(empty);
 const {data,error}=await client.rpc('fju_listar_polos_cadastro');
 if(error){signupFeedback('Erro ao carregar polos: '+error.message,true);signupSubmit.disabled=true;return;}
 signupSubmit.disabled=false;
 for(const item of data||[]){const option=document.createElement('option');option.value=item.id;option.textContent='FJU '+item.nome;signupPolo.append(option);}
}
const signupDetails=createSignupDetails();
const signupGroup=document.createElement('select');signupGroup.id='fju-signup-group';
signupGroup.style.cssText='padding:12px;border-radius:10px;background:white;color:#172033';
for(const [value,label] of [['FJU','FJU (jovem)'],['FTU','FTU'],['Calebe','Calebe'],['EVG','EVG'],['Obreiros','Obreiros'],['Membros','Membros da igreja']])signupGroup.add(new Option(label,value));
const isCoordinatorSignup=()=>new URLSearchParams(window.location.search).get('cadastro')==='1'&&new URLSearchParams(window.location.search).get('tipo')==='coordenador';
const isYouthSignup=()=>signupGroup.value==='FJU'||isCoordinatorSignup();
function syncSignupGroup(){
 const youth=isYouthSignup();
 // A foto é obrigatória tanto para jovens quanto para os demais grupos.
 // Só os dados da ficha (nascimento, telefone e nacionalidade) são exclusivos da FJU.
 const coordinator=isCoordinatorSignup();
 signupDetails.root.hidden=youth&&!coordinator;
 for(const [key,field] of Object.entries(signupDetails.fields)){
  field.required=key==='sex'?false:(coordinator||(!youth&&key==='photo'));
  if(key!=='photo')field.closest('label').style.display=youth?'grid':'none';
 }
 signupDetails.rank.hidden=true;
 // O polo é escolhido já na criação da conta: assim o coordenador sabe quem ainda não confirmou o e-mail.
 signupPolo.hidden=false;signupProjects.hidden=true;
 signupPolo.required=true;
 if(!youth&&!signupInProgress)signupSubmit.disabled=false;
 signupTitle.textContent=isCoordinatorSignup()?({pt:'Cadastro de Coordenador FJU',ja:'FJUコーディネーター登録',en:'FJU Coordinator Registration'}[lang()]):youth?signupText().title:({pt:'Criar conta da igreja',ja:'教会アカウント登録',en:'Create church account'}[lang()]);
}
signupGroup.addEventListener('change',syncSignupGroup);
async function finishChurchGroupSignup(user,details,photo){
 const {error:photoError}=await client.storage.from('fju-inscricoes-fotos').upload(user.id+'/perfil.jpg',photo,{contentType:'image/jpeg',upsert:true});
 if(photoError)throw photoError;
 const {error}=await client.rpc('fju_cadastrar_grupo_igreja',{p_nome:details.name,p_grupo:details.group});
 if(error)throw error;
 sessionStorage.removeItem('fju-church-pending-signup');
}
signupForm.append(signupTitle,signupGroup,signupName,signupDetails.root,signupEmail,signupPassword,signupConfirm,signupPolo,signupProjects,signupNotice,signupSubmit,signupBack);
function signupFeedback(message='',error=false){
 signupNotice.textContent=message;signupNotice.style.display=message?'block':'none';
 signupNotice.style.background=error?'#fff0f0':'#eaf7ef';signupNotice.style.color=error?'#9b1c1c':'#176339';
 setFeedback(message,error);
}
loginForm.insertAdjacentElement('afterend',signupForm);
signupForm.noValidate=true;
const fieldErrors=new Map();
const validationWords={
 pt:['Preencha este campo.','Informe um e-mail válido.','A senha deve ter pelo menos 8 caracteres.','As senhas não coincidem.','Informe pelo menos 2 caracteres.'],
 ja:['この項目を入力してください。','正しいメールアドレスを入力してください。','パスワードは8文字以上必要です。','パスワードが一致しません。','2文字以上入力してください。'],
 en:['Complete this field.','Enter a valid email address.','Password must have at least 8 characters.','Passwords do not match.','Enter at least 2 characters.']
};
function signupRequiredFields(){return [signupName,signupEmail,signupPassword,signupConfirm,signupPolo,...Object.values(signupDetails.fields)];}
function signupError(field){
 if(field.disabled||field.hidden||field.closest('[hidden]')||!field.required)return '';
 const w=validationWords[lang()]||validationWords.pt;
 if(!field.value.trim())return w[0];
 if(field===signupEmail&&!validateSignupEmail(field.value))return w[1];
 if(field===signupPassword&&field.value.length<8)return w[2];
 if(field===signupConfirm&&(field.value.length<8||field.value!==signupPassword.value))return w[3];
 if(field===signupName&&field.value.trim().length<2)return w[4];
 if(!field.validity.valid)return w[0];
 return '';
}
function displaySignupError(field,message){
 let node=fieldErrors.get(field);
 if(!node){node=document.createElement('small');node.setAttribute('role','alert');node.style.cssText='display:none;color:#dc2626;font-weight:700;font-size:13px;line-height:1.5;margin-top:4px';field.insertAdjacentElement('afterend',node);fieldErrors.set(field,node);}
 node.textContent=message;node.style.display=message?'block':'none';
 field.style.border=message?'2px solid #dc2626':'1px solid #8394b5';
 field.style.boxShadow=message?'0 0 0 2px #dc262622':'none';
 field.setAttribute('aria-invalid',message?'true':'false');
}
function checkSignupFields(focus=false){
 let first=null;
 for(const field of signupRequiredFields()){const error=signupError(field);displaySignupError(field,error);if(error&&!first)first=field;}
 if(first&&focus){first.scrollIntoView({behavior:'smooth',block:'center'});first.focus({preventScroll:true});}
 return !first;
}
for(const field of signupRequiredFields()){
 field.addEventListener('input',()=>{if(fieldErrors.has(field))checkSignupFields();});
 field.addEventListener('change',()=>{if(fieldErrors.has(field))checkSignupFields();});
 field.addEventListener('blur',()=>displaySignupError(field,signupError(field)));
}

function localizeSignup(){
 const t=signupText();signupOpen.textContent=t.create;signupTitle.textContent=t.title;
 for(const [input,label] of [[signupName,t.name],[signupEmail,t.email],[signupPassword,t.password],[signupConfirm,t.confirm]]){input.placeholder=label;input.setAttribute('aria-label',label);}
 signupSubmit.textContent=t.submit;signupBack.textContent=t.back;
 signupDetails.localize();syncSignupGroup();
}
signupOpen.addEventListener('click',()=>{signupFeedback();showView('signup');void loadSignupPolos();});
signupBack.addEventListener('click',()=>{setFeedback();showView('login');});
function validateSignupEmail(value){
 const email=String(value||'').trim().toLowerCase();
 const parts=email.split('@');
 if(parts.length!==2||!parts[0]||!parts[1]||/\s/.test(email))return false;
 const domain=parts[1],labels=domain.split('.');
 if(labels.length<2||labels.some(x=>!x||x.startsWith('-')||x.endsWith('-')||!/^[a-z0-9-]+$/.test(x)))return false;
 const tld=labels[labels.length-1];
 return /^[a-z]{2,24}$/.test(tld)&&!['con','cmo','comm','vom','cpm'].includes(tld);
}
signupEmail.addEventListener('blur',()=>{
 signupEmail.setCustomValidity(validateSignupEmail(signupEmail.value)?'':'Confira o domínio do e-mail (ex.: .com, não .con).');
 displaySignupError(signupEmail,signupError(signupEmail));
});
signupEmail.addEventListener('input',()=>signupEmail.setCustomValidity(''));
signupForm.addEventListener('submit',async event=>{
 event.preventDefault();
 if(!checkSignupFields(true))return;
 if(!validateSignupEmail(signupEmail.value)){
  signupFeedback('Confira o endereço de e-mail. O domínio parece incorreto (ex.: .con em vez de .com).',true);
  signupEmail.focus();return;
 }
 if(signupPassword.value!==signupConfirm.value||!fjuStrongPassword(signupPassword.value)){signupFeedback(t('passwordMismatch'),true);return;}
 const coordinatorSignup=isCoordinatorSignup();
 const youthSignup=signupGroup.value==='FJU'&&!coordinatorSignup;
 const details={email:signupEmail.value.trim().toLowerCase(),name:signupName.value.trim(),group:coordinatorSignup?'FJU':signupGroup.value,requested_role:coordinatorSignup?'coordenador':null,polo:signupPolo.value,projects:[...signupProjects.querySelectorAll('input:checked')].map(x=>x.value),...signupDetails.values()};
 signupSubmit.disabled=true;signupInProgress=true;signupFeedback('');
 let created=false;
 try{
  const photo=youthSignup?null:await prepareSignupPhoto(signupDetails.fields.photo.files[0]);
  const {data,error}=await client.auth.signUp({
   email:details.email,password:signupPassword.value,
   options:{data:{full_name:details.name,signup_group:details.group,requested_role:details.requested_role||'membro',requested_polo_id:details.polo||null,signup_details:null},emailRedirectTo:window.location.origin+window.location.pathname}
  });
  if(error)throw error;
  if(data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0){signupFeedback(signupText().duplicate,true);return;}
  created=true;
  if(youthSignup)localStorage.setItem('fju-open-my-page-after-email',details.email);
  if(!youthSignup)sessionStorage.setItem(coordinatorSignup?'fju-coordinator-pending-signup':'fju-church-pending-signup',JSON.stringify(details));
  if(data.session){
   if(coordinatorSignup)await sendCoordinatorSignup(data.user,details,photo);
   else if(!youthSignup)await finishChurchGroupSignup(data.user,details,photo);
   signupForm.reset();syncSignupGroup();await loadAccount();
   if(youthSignup)setFeedback('Conta criada! Confirme seu e-mail para preencher sua ficha na My Page.');
   else setFeedback('Conta criada!');
  }else{
   signupForm.reset();syncSignupGroup();showView('login');setFeedback('');showSignupEmailCard(details.email);
  }
 }catch(error){
  if(created){
   await loadAccount();setFeedback('Conta criada. Conclua sua inscrição na My Page: '+error.message,true);
  }else{
   if(youthSignup)localStorage.removeItem('fju-open-my-page-after-email');
   const duplicate=error.code==='user_already_exists'||error.code==='email_exists'||/already registered|already exists|already been registered/i.test(error.message||'');
   signupFeedback(duplicate?signupText().duplicate:signupText().error+error.message,true);
  }
 }finally{signupSubmit.disabled=false;signupInProgress=false;}
});

function showView(view){
  if(view!=='login')signupEmailCard.hidden=true;
  // The loading view must never be presented to the user.
  if(view==='loading')return;
  dialog.dataset.fjuView=view;
  const forms=[
    ['login',loginForm],
    ['signup',signupForm],
    ['account',myPage],
    ['forgot',forgotForm],
    ['reset',resetForm],
    ['loading',loading]
  ];
  for(const [id,node] of forms)node.hidden=view!==id;
  // Initial screen offers both options, without showing credentials until Login is chosen.
  if(view==='login')loginForm.hidden=true;
  signupOpen.hidden=view!=='login';
  loginOpen.hidden=view!=='login';
  const labels={pt:['Criar conta / Solicitar acesso','Entrar / Login'],ja:['アカウント作成・アクセス申請','ログイン'],en:['Create account / Request access','Sign in / Login']};
  const words=labels[lang()]||labels.pt;
  signupOpen.textContent=words[0];loginOpen.textContent=words[1];
  byId('fju-account-title').textContent=
    view==='forgot'?t('forgotTitle'):view==='reset'?t('resetTitle'):t('title');
  byId('fju-account-subtitle').textContent=
    view==='forgot'?t('forgotSubtitle'):t('subtitle');
  localize();
}
function showDialog(){
  if(!dialog.open)dialog.showModal();
}

function renderYouthWelcomeCard(container){
 const old=container.querySelector('#fju-youth-welcome-card');if(old)old.remove();
 const copy={
  pt:{title:'Bem-vindo ao FJU CONNECT!',intro:'Sua jornada começa agora. Faça check-in quando estiver na igreja, participe das atividades e acumule pontos!',checkin:'Check-in',points:'Ganhe pontos',ranking:'Ranking',more:'SAIBA MAIS — regras e pontuações →',footer:'Entre no FJU CONNECT e participe de tudo!'},
  ja:{title:'FJU CONNECTへようこそ！',intro:'ここからあなたの新しい一歩が始まります。教会にいるときにチェックインし、活動に参加してポイントを貯めましょう！',checkin:'チェックイン',points:'ポイントを獲得',ranking:'ランキング',more:'詳しく見る — ルールとポイント →',footer:'FJU CONNECTに参加して、すべての活動に参加しましょう！'},
  en:{title:'Welcome to FJU CONNECT!',intro:'Your journey starts now. Check in when you are at church, take part in activities, and earn points!',checkin:'Check-in',points:'Earn points',ranking:'Ranking',more:'LEARN MORE — rules and points →',footer:'Join FJU CONNECT and take part in everything!'}
 }[lang()];
 const card=document.createElement('section');card.id='fju-youth-welcome-card';
 card.style.cssText='margin-top:16px;padding:18px;border-radius:16px;background:linear-gradient(135deg,#101f46,#284987);color:#fff;box-shadow:0 12px 28px #132b5630';
 card.innerHTML='<div style="font-size:34px;line-height:1">🎉 🏆</div><h3 style="margin:10px 0 6px;color:#fff"></h3><p data-welcome-intro style="margin:0 0 14px;color:#e5edff;line-height:1.55"></p><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0"><div style="padding:10px 6px;border-radius:10px;background:#ffffff16;text-align:center"><div style="font-size:24px">📍</div><strong data-welcome-checkin style="font-size:12px"></strong></div><div style="padding:10px 6px;border-radius:10px;background:#ffffff16;text-align:center"><div style="font-size:24px">⭐</div><strong data-welcome-points style="font-size:12px"></strong></div><div style="padding:10px 6px;border-radius:10px;background:#ffffff16;text-align:center"><div style="font-size:24px">🏆</div><strong data-welcome-ranking style="font-size:12px"></strong></div></div><a href="regras-pontuacao-${lang()}.html" data-welcome-more style="display:block;text-align:center;padding:13px;border-radius:10px;background:#fff;color:#17376e;font-weight:800;text-decoration:none"></a><p data-welcome-footer style="margin:12px 0 0;text-align:center;color:#dbe6ff;font-size:12px"></p>';
 card.querySelector('h3').textContent=copy.title;
 card.querySelector('[data-welcome-intro]').textContent=copy.intro;
 card.querySelector('[data-welcome-checkin]').textContent=copy.checkin;
 card.querySelector('[data-welcome-points]').textContent=copy.points;
 card.querySelector('[data-welcome-ranking]').textContent=copy.ranking;
 const moreLink=card.querySelector('[data-welcome-more]');
 moreLink.textContent=copy.more;
 moreLink.href=new URL('regras-pontuacao-'+lang()+'.html',document.baseURI).href;
 moreLink.setAttribute('role','link');
 moreLink.addEventListener('click',event=>{
  event.preventDefault();
  const destination=new URL('regras-pontuacao-'+lang()+'.html',document.baseURI);
  if(dialog?.open)dialog.close();
  window.location.assign(destination.href);
 });
 card.querySelector('[data-welcome-footer]').textContent=copy.footer;
 container.append(card);
}

async function renderYouthSignup(user,isAdmin,current){
  let container=byId('fju-youth-signup');
  // Keep requests outside the profile pane, which is hidden on the account home.
  if(container&&container.parentElement!==myPage)myPage.append(container);
  if(!container){
    container=document.createElement('section');
    container.id='fju-youth-signup';
    container.style.cssText='margin:16px 0;padding:16px;border:1px solid #dce2ed;border-radius:14px;background:#f8faff;color:#172033';
    myPage.append(container);
  }
  container.replaceChildren();delete container.dataset.concluido;
  container.hidden=isAdmin;
  if(isAdmin)return null;
  const signupPanelLabels={
    pt:{title:'Cadastro na FJU',approved:'Cadastro aprovado pelo coordenador.',rejected:'Sua inscrição não foi aprovada. Fale com o coordenador do seu polo.',pending:'Sua inscrição foi recebida. Aguarde a análise do coordenador do seu polo.'},
    ja:{title:'FJU登録',approved:'コーディネーターによって登録が承認されました。',rejected:'登録は承認されませんでした。所属教会のコーディネーターにお問い合わせください。',pending:'登録を受け付けました。所属教会のコーディネーターによる確認をお待ちください。'},
    en:{title:'FJU Registration',approved:'Your registration has been approved by the coordinator.',rejected:'Your registration was not approved. Please contact your church coordinator.',pending:'Your registration has been received. Please wait for your church coordinator to review it.'}
  };
  const title=document.createElement('h3');title.style.margin='0 0 8px';
  const status=document.createElement('p');status.setAttribute('role','status');status.style.fontSize='14px';
  const updateSignupPanelLanguage=()=>{
    const words=signupPanelLabels[lang()];
    title.textContent=words.title;
    const state=status.dataset.signupStatus;
    if(state)status.textContent=words[state]||'';
    if(container.querySelector('#fju-youth-welcome-card'))renderYouthWelcomeCard(container);
  };
  updateSignupPanelLanguage();
  if(container._fjuSignupLangHandler)localeSelect?.removeEventListener('change',container._fjuSignupLangHandler);
  container._fjuSignupLangHandler=updateSignupPanelLanguage;
  localeSelect?.addEventListener('change',container._fjuSignupLangHandler);
  container.append(title,status);
  // Render a usable recovery action immediately, before any network requests.
  // Safari sessions may survive while one of the subsequent RPCs fails.
  const retry=document.createElement('button');
  retry.type='button';
  retry.textContent='Concluir cadastro / Enviar solicitação';
  retry.style.cssText='display:block;width:100%;padding:13px;margin:10px 0;border:0;border-radius:10px;background:#253b75;color:white;font-weight:700';
  retry.addEventListener('click',async()=>{
    retry.disabled=true;
    try{
      const {data:polos,error:poloError}=await client.rpc('fju_listar_polos_cadastro');
      if(poloError)throw poloError;
      const existingForm=container.querySelector('form');
      if(existingForm){existingForm.scrollIntoView({block:'nearest'});retry.remove();return;}
      const form=document.createElement('form');form.style.cssText='display:grid;gap:10px;margin-top:12px';
      const name=document.createElement('input');name.required=true;name.placeholder='Nome completo';name.value=user.user_metadata?.full_name||'';
      const polo=document.createElement('select');polo.required=true;
      const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Selecione seu polo';polo.append(placeholder);
      for(const item of polos||[]){const opt=document.createElement('option');opt.value=item.id;opt.textContent='FJU '+item.nome;polo.append(opt);}
      const details=createSignupDetails();
      const projects=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent='Projetos';projects.append(legend);
      for(const project of ['Esporte','Cultura','Mídia','Banda']){
        const label=document.createElement('label');label.style.cssText='display:flex;gap:8px;align-items:center';
        const check=document.createElement('input');check.type='checkbox';check.value=project;
        label.append(check,document.createTextNode(project));projects.append(label);
      }
      const submit=document.createElement('button');submit.type='submit';submit.textContent='Salvar ficha';submit.style.cssText='padding:12px;background:#253b75;color:white;border:0;border-radius:10px';
      form.append(name,details.root,polo,projects,submit);container.append(form);retry.remove();
      form.addEventListener('submit',async e=>{
        e.preventDefault();submit.disabled=true;status.textContent='Enviando solicitação…';
        try{
          const photo=await prepareSignupPhoto(details.fields.photo.files[0]);
          await sendDetailedSignup(user,{name:name.value.trim(),polo:polo.value,projects:[...projects.querySelectorAll('input:checked')].map(x=>x.value),...details.values()},photo);
          form.remove();status.textContent='Solicitação enviada. Aguarde a aprovação do coordenador.';
        }catch(err){status.textContent='Erro ao enviar: '+err.message;submit.disabled=false;}
      });
    }catch(err){status.textContent='Não foi possível carregar o formulário: '+err.message;retry.disabled=false;}
  });
  container.append(retry);
  const {data:groups,error:groupError}=await client.rpc('fju_meu_grupo_igreja');
  if(current!==updateSequence||passwordRecovery)return;
  const group=Array.isArray(groups)?groups[0]:groups;
  const churchGroups=['FTU','Calebe','EVG','Obreiros','Membros'];
  const requestedChurchGroup=churchGroups.includes(user.user_metadata?.signup_group)?user.user_metadata.signup_group:null;
  if(group){
    container.dataset.concluido='1';
    sessionStorage.removeItem('fju-church-pending-signup');
    title.textContent=({pt:'Minha conta da igreja',ja:'教会アカウント',en:'My church account'}[lang()]);
    status.textContent=group.grupo+' · '+({pt:'Conta ativa para comentários e check-in.',ja:'コメントとチェックインをご利用いただけます。',en:'Account active for comments and check-in.'}[lang()]);
    byId('fju-member-card-name').textContent=group.nome;
    byId('fju-member-card-polo').textContent=group.grupo;
    byId('fju-member-card-project').textContent='FJU CONNECT JAPAN';
    byId('fju-member-card-rank').textContent=({pt:'Conta da igreja',ja:'教会アカウント',en:'Church account'}[lang()]);
    return group.grupo;
  }
  if(groupError&&requestedChurchGroup){
    title.textContent=({pt:'Cadastro da igreja',ja:'教会アカウント登録',en:'Church registration'}[lang()]);
    status.textContent=({pt:'O cadastro dos grupos está temporariamente indisponível. Avise a administração da igreja.',ja:'現在、グループ登録をご利用いただけません。教会の管理者にお問い合わせください。',en:'Church group registration is currently unavailable. Please contact the church administrator.'}[lang()]);
    return requestedChurchGroup;
  }
  let pendingGroup=null;
  try{pendingGroup=JSON.parse(sessionStorage.getItem('fju-church-pending-signup')||'null');}catch(_){}
  // A escolha do grupo fica também no Supabase Auth para concluir em outro aparelho.
  // Nunca usamos o metadado para conceder privilégios: o servidor valida o cadastro.
  if(!pendingGroup&&requestedChurchGroup)pendingGroup={email:user.email,name:user.user_metadata?.full_name||'',group:requestedChurchGroup};
  if(pendingGroup?.email?.toLowerCase()===user.email?.toLowerCase()){
    title.textContent='Concluir conta da igreja';
    const form=document.createElement('form');
    const photo=document.createElement('input');photo.type='file';photo.accept='image/*';photo.required=true;
    const button=document.createElement('button');button.textContent='Concluir cadastro';
    form.append(photo,button);container.append(form);
    form.addEventListener('submit',async e=>{
      e.preventDefault();button.disabled=true;
      try{
        await finishChurchGroupSignup(user,pendingGroup,await prepareSignupPhoto(photo.files[0]));
        form.remove();status.textContent='Cadastro concluído. Comentários e check-in liberados.';
        await loadAccount();
      }catch(err){status.textContent=err.message;button.disabled=false;}
    });
    return pendingGroup.group;
  }
  // Contas do link exclusivo nunca devem cair na inscrição de jovens.
  if(user.user_metadata?.requested_role==='coordenador'){
    let pendingCoordinator=null;
    try{pendingCoordinator=JSON.parse(sessionStorage.getItem('fju-coordinator-pending-signup')||'null');}catch(_){}
    if(pendingCoordinator?.email?.toLowerCase()!==user.email?.toLowerCase())pendingCoordinator=null;
    const poloId=pendingCoordinator?.polo||user.user_metadata?.requested_polo_id;
    title.textContent='Cadastro de coordenador FJU';
    const {data:requests,error:requestError}=await client.from('fju_cadastros_coordenadores').select('status').eq('usuario_id',user.id).limit(1);
    // A tabela é restrita por RLS; não confundir ausência de leitura com ausência de pedido.
    if(requestError){status.textContent='Aguardando análise do Nacional. Caso ainda não tenha enviado o pedido, conclua abaixo.';}
    else if(requests?.length){status.textContent='Pedido registrado. Aguarde aprovação do Nacional.';return;}
    if(!poloId){status.textContent='Não encontramos o polo escolhido. Entre novamente pelo link exclusivo de coordenadores para selecionar seu polo.';return;}
    status.textContent='Confirme o envio do seu pedido de coordenador para o Nacional.';
    const form=document.createElement('form');form.style.display='grid';form.style.gap='10px';
    const photo=document.createElement('input');photo.type='file';photo.accept='image/*';photo.required=true;
    const button=document.createElement('button');button.type='submit';button.textContent='Enviar pedido ao Nacional';
    form.append(photo,button);container.append(form);
    form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;try{
      await sendCoordinatorSignup(user,{polo:poloId,name:pendingCoordinator?.name||user.user_metadata?.full_name||user.email},await prepareSignupPhoto(photo.files[0]));
      form.remove();status.textContent='Pedido de coordenador enviado. Aguarde aprovação do Nacional.';
    }catch(err){status.textContent='Não foi possível enviar: '+err.message;button.disabled=false;}});
    return;
  }
  const {data:existing,error:existingError}=await client.rpc('fju_consultar_minha_inscricao');
  if(current!==updateSequence||passwordRecovery)return;
  // RETURNS TABLE RPC yields [] when no inscription exists. An empty array is truthy.
  const currentSignup=Array.isArray(existing)?existing[0]:existing;
  let pending=null;
  try{pending=JSON.parse(sessionStorage.getItem('fju-youth-pending-signup')||'null');}catch(_){}
  if(pending?.email?.toLowerCase()!==user.email?.toLowerCase())pending=null;
  if(!existingError&&currentSignup){retry.remove();
    if(currentSignup.status==='aprovado')container.dataset.concluido='1';
    status.dataset.signupStatus=currentSignup.status==='aprovado'?'approved':currentSignup.status==='rejeitado'?'rejected':'pending';
    updateSignupPanelLanguage();
    renderYouthWelcomeCard(container);
    if(currentSignup.status==='pendente'){
      try{
        const {data:det}=await client.rpc('fju_minha_inscricao_detalhe');
        const d=Array.isArray(det)?det[0]:det;
        if(d&&current===updateSequence){
          const when=d.criado_em?new Intl.DateTimeFormat(lang()==='ja'?'ja-JP':lang()==='en'?'en-US':'pt-BR',{timeZone:'Asia/Tokyo',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(d.criado_em)):'';
          const box=document.createElement('p');box.id='fju-signup-pending-detail';
          box.style.cssText='margin:10px 0 0;padding:12px 14px;border-radius:12px;background:#fff7e6;border:1px solid #f3d9a4;color:#6b4500;font-size:14px;line-height:1.5';
          box.textContent=lang()==='ja'?`⏳ ${when} に申請しました（${d.polo_nome}）。${d.coordenadores?'承認担当：'+d.coordenadores+'。':''}承認されると、このマイページが使えるようになります。`:lang()==='en'?`⏳ Request sent on ${when} (${d.polo_nome}). ${d.coordenadores?'Approver: '+d.coordenadores+'. ':''}Your My Page opens as soon as it is approved.`:`⏳ Inscrição enviada em ${when} para FJU ${d.polo_nome}. ${d.coordenadores?'Quem aprova: '+d.coordenadores+'. ':''}Assim que for aprovada, sua My Page é liberada.`;
          byId('fju-signup-pending-detail')?.remove();status.after(box);
        }
      }catch(_){}
    }
    return;
  }
  if(existingError){status.textContent='Não foi possível verificar seu cadastro: '+existingError.message;return;}
  const {data:polos,error:poloError}=await client.rpc('fju_listar_polos_cadastro');
  if(current!==updateSequence||passwordRecovery)return;
  if(poloError){status.textContent='Não foi possível carregar os polos: '+poloError.message;return;}
  status.textContent='Complete seus dados, selecione a foto e escolha seu polo e projetos. O coordenador verificará sua inscrição.';
  const form=document.createElement('form');form.style.display='grid';form.style.gap='10px';
  const name=document.createElement('input');name.required=true;name.maxLength=120;name.minLength=2;name.placeholder='Nome completo';name.setAttribute('aria-label','Nome completo');
  const polo=document.createElement('select');polo.required=true;polo.setAttribute('aria-label','Selecione seu polo');
  const empty=document.createElement('option');empty.value='';empty.textContent='Selecione seu polo';polo.append(empty);
  for(const item of polos||[]){const option=document.createElement('option');option.value=item.id;option.textContent='FJU '+item.nome;polo.append(option);}
  const projects=document.createElement('fieldset');projects.style.cssText='border:1px solid #dce2ed;border-radius:10px';
  const legend=document.createElement('legend');legend.textContent='Projetos';projects.append(legend);
  for(const project of ['Esporte','Cultura','Mídia','Banda']){
    const label=document.createElement('label');label.style.cssText='display:flex;align-items:center;gap:8px;padding:5px 0';
    const check=document.createElement('input');check.type='checkbox';check.value=project;check.style.cssText='appearance:auto;-webkit-appearance:checkbox;width:22px;height:22px;min-width:22px;min-height:22px;accent-color:#253b75;opacity:1';
    check.addEventListener('change',()=>{const selected=projects.querySelectorAll('input:checked');if(selected.length>4){check.checked=false;status.textContent='Você pode solicitar no máximo quatro projetos.';}});
    label.append(check,document.createTextNode(project));projects.append(label);
  }
  const button=document.createElement('button');button.type='submit';button.textContent='Salvar ficha';button.style.cssText='padding:12px;border:0;border-radius:10px;background:#253b75;color:white;font-weight:700';
  const details=createSignupDetails();
  name.value=pending?.name||user.user_metadata?.full_name||'';
  polo.value=pending?.polo||user.user_metadata?.requested_polo_id||'';
  details.fields.birth.value=pending?.birth||'';
  details.fields.phone.value=pending?.phone||'';
  details.fields.nationality.value=pending?.nationality||'';
  details.fields.sex.value=pending?.sex||'';
  for(const check of projects.querySelectorAll('input'))check.checked=(pending?.projects||[]).includes(check.value);
  form.append(name,details.root,polo,projects,button);container.append(form);retry.remove();
  form.addEventListener('submit',async event=>{
    event.preventDefault();button.disabled=true;status.textContent='Enviando inscrição…';
    const selected=[...projects.querySelectorAll('input:checked')].map(x=>x.value);
    try{
     const photo=await prepareSignupPhoto(details.fields.photo.files[0]);
     await sendDetailedSignup(user,{name:name.value.trim(),polo:polo.value,projects:selected,...details.values()},photo);
     form.remove();status.textContent='Ficha salva! Sua inscrição foi enviada ao coordenador. Aguarde a aprovação.';
     renderYouthWelcomeCard(container);
    }catch(error){status.textContent='Não foi possível enviar: '+error.message;button.disabled=false;}

  });
}


// Coordinator My Page: the verified leadership dashboard lives inside My Page.
// Both GitHub Pages paths share one origin and the same Supabase Auth storage key.
// The admin application still checks fju_perfis and Supabase RLS independently.
function setupMyPagePhotoUpload(){
 const pane=byId('fju-youth-profile-pane');if(!pane||byId('fju-my-page-photo-upload'))return;
 const words={
  pt:{choose:'Trocar foto do perfil',uploading:'Salvando foto…',success:'Foto atualizada.',failed:'Não foi possível salvar: ',empty:'Escolha uma imagem válida.'},
  ja:{choose:'プロフィール写真を変更',uploading:'写真を保存中…',success:'写真を更新しました。',failed:'保存できませんでした: ',empty:'有効な画像を選択してください。'},
  en:{choose:'Change profile photo',uploading:'Saving photo…',success:'Photo updated.',failed:'Could not save: ',empty:'Choose a valid image.'}
 }[lang()]||{choose:'Trocar foto do perfil',uploading:'Salvando foto…',success:'Foto atualizada.',failed:'Não foi possível salvar: ',empty:'Escolha uma imagem válida.'};
 const area=document.createElement('div');area.id='fju-my-page-photo-upload';area.className='fju-profile-photo-inline';
 const input=document.createElement('input');input.type='file';input.accept='image/*';input.id='fju-profile-photo-input';input.setAttribute('aria-label',words.choose);input.hidden=true;
 const avatarWrap=byId('fju-youth-hero-photo')?.parentElement;
 if(!avatarWrap)return;
 avatarWrap.classList.add('fju-youth-avatar-editable');
 const camera=document.createElement('button');camera.type='button';camera.className='fju-youth-avatar-camera';camera.setAttribute('aria-label',words.choose);camera.title=words.choose;
 camera.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z"/><circle cx="12" cy="13" r="3.5"/></svg>';
 const status=document.createElement('span');status.className='fju-youth-avatar-photo-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 area.append(input,status);avatarWrap.append(camera,area);
 camera.addEventListener('click',()=>input.click());
 input.addEventListener('change',async()=>{
  const file=input.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){status.textContent=words.empty;input.value='';return;}
  camera.disabled=true;status.textContent=words.uploading;
  let previewUrl='';
  try{
   const {data:{user},error:authError}=await client.auth.getUser();
   if(authError||!user)throw new Error('Entre novamente na sua conta.');
   const photo=await prepareSignupPhoto(file);
   const {error}=await client.storage.from('fju-inscricoes-fotos').upload(user.id+'/perfil.jpg',photo,{contentType:'image/jpeg',upsert:true});
   if(error)throw error;
   clearHeaderAvatarObjectUrl();headerAvatarObjectUrl=URL.createObjectURL(photo);
   for(const id of ['fju-member-card-photo','fju-youth-hero-photo']){
    const img=byId(id);if(img){img.src=headerAvatarObjectUrl;img.hidden=false;}
   }
   const fallback=byId('fju-youth-hero-fallback');if(fallback)fallback.hidden=true;
   const accountAvatar=byId('fju-account-avatar-photo');if(accountAvatar){accountAvatar.src=headerAvatarObjectUrl;accountAvatar.hidden=false;}
   status.textContent=words.success;void setupYouthProfileCompletion();
  }catch(error){status.textContent=words.failed+(error?.message||'Tente novamente.');}
  finally{camera.disabled=false;input.value='';}
 });
}
function renderUnifiedCoordinatorPage(enabled){
 let section=byId('fju-coordinator-unified');
 if(!section){
  section=document.createElement('section');
  section.id='fju-coordinator-unified';
  section.style.cssText='width:100%;min-width:0;margin:0 auto';
  const bar=document.createElement('div');
  bar.style.cssText='display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 8px';
  const title=document.createElement('strong');title.id='fju-coordinator-unified-title';title.textContent='Painel de Controle';
  bar.append(title);
  // One app-style entry opens the complete profile (photo, identity, language and password).
  const profile=document.createElement('button');
  profile.type='button';profile.id='fju-coordinator-profile-tile';
  profile.setAttribute('aria-label','Abrir Meu Perfil');
  profile.style.cssText='display:flex;align-items:center;gap:14px;width:100%;padding:16px;margin:8px 0 16px;border:1px solid #dce3ef;border-radius:18px;background:#fff;color:#15213d;text-align:left;font-size:16px;font-weight:700;box-shadow:0 6px 18px #1a31540d';
  profile.innerHTML='<span aria-hidden="true" style="display:grid;place-items:center;width:54px;height:54px;border-radius:15px;background:linear-gradient(145deg,#60b6ff,#1767e4);color:white;font-size:27px">♙</span><span>Meu Perfil<small style="display:block;font-size:12px;font-weight:400;color:#65748d;margin-top:3px">Foto, dados, idioma e senha</small></span><span aria-hidden="true" style="margin-left:auto;color:#8798b2;font-size:26px">›</span>';
  profile.querySelector('span').textContent='👤';
  profile.addEventListener('click',()=>{
   section.style.setProperty('display','none','important');
   showYouthPane('profile');
  });
  section.append(profile);
  // National admins need the full dashboard, not the clipped embedded preview.
  const fullDashboard=document.createElement('a');
  fullDashboard.id='fju-national-full-dashboard';
  fullDashboard.href='https://admin.fju.jp/';
  fullDashboard.textContent='Abrir Painel Nacional completo';
  fullDashboard.style.cssText='display:none;margin:4px 8px 14px;padding:15px 18px;border-radius:14px;background:#142d59;color:#fff;text-decoration:none;text-align:center;font-weight:700;font-size:15px';
  section.append(fullDashboard);
  const frame=document.createElement('iframe');
  frame.id='fju-coordinator-unified-frame';frame.title='Painel de Controle FJU';frame.loading='eager';
  frame.style.cssText='display:block;width:100%;height:420px;min-height:0;border:0;border-radius:16px;background:#f4f6f9';
  // Same-origin admin page: compact its chrome when embedded in My Page.
  frame.addEventListener('load',()=>{
   try{
    const doc=frame.contentDocument;
    if(!doc||!doc.head)return;
    if(!doc.getElementById('fju-my-page-embedded-style')){
     const style=doc.createElement('style');
     style.id='fju-my-page-embedded-style';
     style.textContent=`
       html,body{background:#f4f6fa!important;overflow-x:hidden!important;overflow-y:hidden!important;height:auto!important;min-height:0!important}
       body>header,body>footer,.fju-session-bar,.fju-validation-notice,
       #fju-coord-personal-area a.fju-coord-personal-link[href='#fju-coord-personal-detail']:has([data-personal-key='journey']),
       #fju-coord-personal-area a.fju-coord-personal-link:has([data-personal-key='projects']){display:none!important}
       #fju-my-page,#fju-admin-language-settings,.fju-content-toolbar,
       .fju-overview-intro,.fju-actions-title{display:none!important}
       #app,.fju-admin-workspace,.fju-admin-content{margin-top:0!important;padding-top:0!important}
       .fju-admin-workspace,.fju-admin-content,#app,#inicio{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important}
       .fju-admin-content{padding:8px!important}
       /* Compact dashboard icons: avoid stretched grid rows and empty vertical bands. */
       #inicio .fju-dashboard-actions,
       #inicio .fju-personal-actions,
       #inicio .fju-my-area-grid,
       #inicio .fju-app-grid{
         display:grid!important;
         grid-template-columns:repeat(3,minmax(0,1fr))!important;
         grid-auto-rows:max-content!important;
         align-content:start!important;
         align-items:start!important;
         gap:14px 8px!important;
         min-height:0!important;
         height:auto!important;
         margin:12px 0 22px!important;
       }
       #inicio .fju-dashboard-actions>*,
       #inicio .fju-personal-actions>*,
       #inicio .fju-my-area-grid>*,
       #inicio .fju-app-grid>*{
         align-self:start!important;
         min-height:0!important;
         height:auto!important;
         margin:0!important;
       }
       #inicio .fju-dashboard-actions .fju-action-card{
         padding:10px 4px!important;
         gap:5px!important;
       }
       #inicio .fju-dashboard-actions .fju-action-card .fju-action-icon{
         width:58px!important;height:58px!important;
         margin:0 auto 4px!important;
       }
       #inicio .fju-dashboard-actions .fju-action-card>span:not(.fju-action-icon),
       #inicio .fju-dashboard-actions .fju-action-arrow{display:none!important}
       #inicio .fju-dashboard-actions .fju-action-card strong{
         font-size:12px!important;line-height:1.25!important;
         text-align:center!important;overflow-wrap:anywhere!important
       }
       #inicio .fju-dashboard-actions .fju-action-card{box-shadow:none!important}
       #inicio .fju-dashboard-actions+*{margin-top:12px!important}
       #inicio{margin-top:0!important}
       @media(max-width:700px){.fju-admin-content{padding:4px!important}}
     `;
     doc.head.append(style);
    }
    // Remove stale personal shortcuts even when Safari reuses an old admin script.
    const cleanLegacyShortcuts=()=>{
     for(const key of ['journey','projects']){
      doc.querySelectorAll('[data-personal-key="'+key+'"]').forEach(label=>{
       const tile=label.closest('.fju-coord-personal-link');
       if(tile)tile.remove();
      });
     }
    };
    cleanLegacyShortcuts();
    // The coordinator's embedded dashboard must never identify itself as National.
    const syncCoordinatorHeading=()=>{
     if(lastRole==='national')return;
     const hero=doc.querySelector('.fju-national-hero');
     if(!hero)return;
     hero.setAttribute('aria-label','Painel do Coordenador');
     const heading=hero.querySelector('h2');
     const subtitle=hero.querySelector('p');
     if(heading)heading.textContent='Painel do Coordenador';
     if(subtitle)subtitle.textContent='Gestão da FJU da sua igreja.';
    };
    syncCoordinatorHeading();
    // Expand the frame to its document, so the iPhone has only one scrolling area.
    const fit=()=>{
     if(!frame.isConnected||section.dataset.enabled!=='1')return;
     // The admin document can have a tall min-height even when its actual
     // content is short. Measure the bottom of the visible active panel instead.
     const visiblePanel=[...doc.querySelectorAll('#app .panel')].find(el=>{
      const css=doc.defaultView.getComputedStyle(el);
      return !el.classList.contains('hidden')&&!el.hidden&&css.display!=='none';
     });
     const shell=doc.getElementById('fju-coord-app-shell');
     // Measure actual visible children, never the stretched parent panel.
     // A flex/grid parent may occupy an entire viewport despite empty content.
     const root=visiblePanel?.id==='inicio'&&shell?shell:visiblePanel||shell;
     if(!root)return;
     const visible=el=>{
      if(el.hidden||el.closest('[hidden],.hidden'))return false;
      const cs=doc.defaultView.getComputedStyle(el);
      return cs.display!=='none'&&cs.visibility!=='hidden'&&cs.position!=='fixed'&&cs.position!=='absolute';
     };
     const children=[...root.children].filter(visible);
     const bottoms=children.map(el=>el.getBoundingClientRect().bottom).filter(Number.isFinite);
     if(!bottoms.length)return;
     const measured=Math.ceil(Math.max(...bottoms)+(doc.defaultView?.scrollY||0)+12);
     const height=Math.max(180,Math.min(measured,16000));
     if(Math.abs(frame.offsetHeight-height)>4)frame.style.height=height+'px';
    };
    // On iPhone, keep the full National dashboard scrollable instead of
    // shrinking the iframe to the first visible row of cards.
    if(lastRole==='national'){
     doc.documentElement.style.setProperty('overflow-y','auto','important');
     doc.body.style.setProperty('overflow-y','auto','important');
     frame.style.height='min(72dvh, 760px)';
     frame.style.minHeight='420px';
     frame.style.overflow='auto';
     frame.setAttribute('scrolling','yes');
     return;
    }
    fit();
    // Observe structural changes only. Watching style changes causes a resize loop
    // because fit() itself writes the iframe height.
    frame._fjuMutationObserver?.disconnect();
    const observer=new MutationObserver(()=>{cleanLegacyShortcuts();requestAnimationFrame(fit);});
    observer.observe(doc.body,{subtree:true,childList:true,characterData:true});
    frame._fjuMutationObserver=observer;
    frame._fjuResizeObserver?.disconnect();
    if(typeof ResizeObserver!=='undefined'){
     frame._fjuResizeObserver=new ResizeObserver(()=>requestAnimationFrame(fit));
     frame._fjuResizeObserver.observe(doc.body);
    }
    doc.defaultView?.addEventListener('resize',fit,{passive:true});

   }catch(error){console.warn('Painel integrado: ajuste visual indisponível',error);}
  });
  section.append(bar,frame);
  byId('fju-youth-dashboard').insertAdjacentElement('afterend',section);
  byId('fju-youth-back')?.addEventListener('click',()=>{
   if(section.dataset.enabled!=='1')return;
   section.style.removeProperty('display');
   section.hidden=false;
   byId('fju-youth-dashboard')?.style.setProperty('display','none','important');
  });
 }
 section.dataset.enabled=enabled?'1':'0';
 section.hidden=!enabled;
 if(!enabled)section.style.setProperty('display','none','important');
 const home=byId('fju-youth-dashboard');
 const access=byId('fju-account-admin-access');
 const adminTile=byId('fju-youth-admin-tile');
 if(enabled){
  // CSS grid styles override the HTML hidden attribute in some mobile browsers.
  // Force the old menu offscreen: coordinator sees their dashboard immediately.
  home?.style.setProperty('display','none','important');
  access?.style.setProperty('display','none','important');
  adminTile?.style.setProperty('display','none','important');
  section.style.removeProperty('display');
  section.style.setProperty('display','block','important');
  const fullDashboard=byId('fju-national-full-dashboard');
  if(fullDashboard)fullDashboard.style.display=lastRole==='national'?'block':'none';
  const frame=byId('fju-coordinator-unified-frame');
  if(lastRole==='national'){
   frame.style.display='none';
   frame.removeAttribute('src');
  }else{
   frame.style.display='block';
  }
  if(lastRole!=='national'&&!frame.getAttribute('src'))frame.src='https://admin.fju.jp/?embed=1&ui=20261028-no-journey-252';
  const l=lang();
  byId('fju-coordinator-unified-title').textContent=l==='ja'?'管理パネル':l==='en'?'Control Panel':'Painel de Controle';
  const profileLabel=section.querySelector('button');
  profileLabel.textContent=l==='ja'?'マイプロフィール':l==='en'?'My profile':'Meu perfil';
  dialog.style.setProperty('width','calc(100vw - 12px)','important');
  dialog.style.setProperty('max-width','1200px','important');
 }else{
  home?.style.removeProperty('display');
  access?.style.removeProperty('display');
  adminTile?.style.removeProperty('display');
  const fullDashboard=byId('fju-national-full-dashboard');if(fullDashboard)fullDashboard.style.display='none';
  section.style.setProperty('display','none','important');
  const hiddenFrame=byId('fju-coordinator-unified-frame');
  if(hiddenFrame)hiddenFrame.style.setProperty('display','none','important');
  dialog.style.removeProperty('width');
  dialog.style.removeProperty('max-width');
  const frame=byId('fju-coordinator-unified-frame');
  if(frame?.getAttribute('src'))frame.removeAttribute('src');
 }
}

async function loadAccount({keepAccountVisible=false,navigateAdmin=false}={}){
  const current=++updateSequence;
  dialog.dataset.fjuAccountState='checking';
  // Reset the displayed role synchronously, before the first await. Otherwise the
  // previous National role remains in the account header while getUser/profile load.
  lastRole='member';
  localize();
  // Never show the previous account's role card or dashboard while identity is being revalidated.
  const staleCard=byId('fju-member-collectible');if(staleCard){staleCard.hidden=true;staleCard.style.setProperty('display','none','important');}
  const staleNational=byId('fju-national-full-dashboard');if(staleNational){staleNational.hidden=true;staleNational.style.setProperty('display','none','important');}
  const staleYouthAdmin=byId('fju-youth-admin-tile');if(staleYouthAdmin){staleYouthAdmin.hidden=true;staleYouthAdmin.style.setProperty('display','none','important');}
  const staleShortcut=byId('fju-my-page-admin-shortcut');if(staleShortcut){staleShortcut.hidden=true;staleShortcut.style.setProperty('display','none','important');}
  const staleProfileLink=byId('fju-profile-admin-panel-link');if(staleProfileLink){staleProfileLink.hidden=true;staleProfileLink.style.setProperty('display','none','important');}
  // Keep every privileged surface closed until this exact session's profile is verified.
  if(accountAccess)accountAccess.hidden=true;
  if(adminButton){adminButton.hidden=true;adminButton.style.setProperty('display','none','important');}
  const youthAdmin=byId('fju-youth-admin-tile');if(youthAdmin){youthAdmin.hidden=true;youthAdmin.style.setProperty('display','none','important');}
  const adminShortcut=byId('fju-my-page-admin-shortcut');if(adminShortcut){adminShortcut.hidden=true;adminShortcut.style.setProperty('display','none','important');}
  const profileAdminLink=byId('fju-profile-admin-panel-link');if(profileAdminLink){profileAdminLink.hidden=true;profileAdminLink.style.setProperty('display','none','important');}
  renderUnifiedCoordinatorPage(false);
  // Validate the session and its database role before exposing any account dashboard.
  try{
    const {data:{user},error}=await client.auth.getUser();
    if(current!==updateSequence||passwordRecovery)return;
    if(error||!user){
      dialog.dataset.fjuAccountState='ready';
      authenticated=false;userEmail='';lastRole='';activeUserId='';preferredLanguageUser=null;
      renderHeaderAccount(null);
      showView('login');
      return;
    }
    const pendingEmail=localStorage.getItem('fju-open-my-page-after-email');
    if(user.email_confirmed_at&&pendingEmail===String(user.email||'').toLowerCase()){
      localStorage.removeItem('fju-open-my-page-after-email');
      showDialog();
    }
    // A inscrição de jovem é criada somente depois da confirmação do e-mail, quando a pessoa salva a ficha na My Page.
    authenticated=true;activeUserId=user.id;userEmail=user.email||'';preferredLanguageUser=user;const savedLanguage=user.user_metadata?.preferred_language;
    // O idioma escolhido neste aparelho vence o que está guardado na conta.
    if(['pt','ja','en'].includes(savedLanguage)&&!window.fjuIdioma?.escolhido()){window.fjuIdioma?.definir(savedLanguage,false);if(localeSelect){localeSelect.value=savedLanguage;localeSelect.dispatchEvent(new Event('change',{bubbles:true}));}}
    renderHeaderAccount(user);
    byId('fju-account-email').textContent=userEmail;
    const memberCard=byId('fju-member-collectible');
    if(memberCard)memberCard.hidden=true;
    lastRole='member';
    let verifiedAdmin=false;
    let churchName='';
    const {data:profile,error:profileError}=await client
      .from('fju_perfis')
      .select('papel,polo_id,ativo')
      .eq('usuario_id',user.id)
      .maybeSingle();
    if(current!==updateSequence||passwordRecovery)return;
    // Clear leadership UI before any youth/member early return.
    const currentIsAdmin=Boolean(profile?.ativo&&['nacional','coordenador'].includes(profile.papel)&&(profile.papel!=='coordenador'||profile.polo_id));
    if(!currentIsAdmin){lastRole='member';renderUnifiedCoordinatorPage(false);const nationalDashboard=byId('fju-national-full-dashboard');if(nationalDashboard)nationalDashboard.style.display='none';}
    // Handle pending youth access before optional avatar and card requests.
    if(!profile?.ativo || !['nacional','coordenador'].includes(profile.papel)){
      const requestSection=byId('fju-youth-signup');
      // Keep the account view concealed until youth access checks finish.
      // Releasing the gate here exposed stale privileged UI while async checks ran.
      showView('account');
      if(requestSection){myPage.append(requestSection);requestSection.hidden=false;}
      const group=await renderYouthSignup(user,false,current);
      if(current!==updateSequence||passwordRecovery)return;
      if(!group){
        const {data:requests,error:requestError}=await client.rpc('fju_consultar_minha_inscricao');
        const {data:links,error:linkError}=await client.from('fju_vinculos_conta_jovem').select('jovem_id').eq('usuario_id',user.id).eq('ativo',true).limit(1);
        if(current!==updateSequence||passwordRecovery)return;
        const request=Array.isArray(requests)?requests[0]:requests;
        if(requestError||linkError||!links?.length||request?.status!=='aprovado'){
          byId('fju-youth-dashboard').hidden=true;
          accountAccess.hidden=true;
          signupOpen.hidden=true;
          loginOpen.hidden=true;
          setFeedback(request?.status==='pendente'?'Solicitação recebida. Aguarde aprovação.':'Complete o cadastro para solicitar acesso.');
          dialog.dataset.fjuAccountState='ready';
          return;
        }
      }
      if(requestSection&&requestSection.parentElement!==myPage)myPage.append(requestSection);
    }
    await loadStoredHeaderAvatar(user,current);
    if(current!==updateSequence||passwordRecovery)return;
    const cardPhoto=byId('fju-member-card-photo');
    if(cardPhoto&&headerAvatar?.src&&!headerAvatar.hidden){cardPhoto.src=headerAvatar.src;cardPhoto.hidden=false;}
    if(profileError){
      setFeedback(t('profileError'),true);
    }else if(profile?.ativo&&['nacional','coordenador'].includes(profile.papel)&&(profile.papel!=='coordenador'||Boolean(profile.polo_id))){
      lastRole=profile.papel==='nacional'?'national':'coordinator';
      verifiedAdmin=true;
      if(profile.papel==='coordenador'&&profile.polo_id){
        const {data:polo}=await client.from('fju_polos').select('nome')
          .eq('id',profile.polo_id).maybeSingle();
        if(current!==updateSequence||passwordRecovery)return;
        churchName=polo?.nome||'';
      }
    }
    if(churchName&&byId('fju-member-card-polo'))byId('fju-member-card-polo').textContent='FJU '+churchName;
    if(verifiedAdmin&&memberCard){
      byId('fju-member-card-name').textContent=profile.papel==='nacional'?'FJU JAPAN':'FJU '+(churchName||'Coordenador');
      byId('fju-member-card-polo').textContent=churchName?'FJU '+churchName:'FJU JAPAN';
      byId('fju-member-card-project').textContent='Painel administrativo';
      byId('fju-member-card-rank').textContent=profile.papel==='nacional'?'Administrador Nacional':'Coordenador';
      memberCard.hidden=false;
    }
    if(!verifiedAdmin){
      const {data:cards}=await client.rpc('fju_consultar_meu_cartao_jovem');
      if(current!==updateSequence||passwordRecovery)return;
      const card=Array.isArray(cards)?cards[0]:cards;
      if(card){
        byId('fju-member-card-name').textContent=card.nome_completo;
        byId('fju-member-card-polo').textContent='FJU '+card.polo_nome;
        byId('fju-member-card-project').textContent=(card.projetos||[]).join(' · ')||'FJU JAPAN';
        byId('fju-member-card-rank').textContent=card.categoria==='inconstante'||String(card.patente||'').toLowerCase()==='inconstante'?'Normal':(card.patente||(card.categoria==='firme'?'Firme':'Normal'));
        const {data:profileDetails,error:profileDetailsError}=await client.rpc('fju_ler_meu_perfil');
        if(current!==updateSequence||passwordRecovery)return;
        renderCurrentRankTenure(card.patente,profileDetailsError?{}:(profileDetails?.complementos||{}));
      }else{
        renderCurrentRankTenure('',{});
      }
      if(memberCard)memberCard.hidden=false;
      // Prefer the photo already saved in the approved youth record.
      // The RPC only exposes the signed-in user's own linked youth ID.
      let registeredPhoto=null;
      const {data:linkedYouthId,error:linkedYouthError}=await client.rpc('fju_meu_jovem_foto_id');
      if(!linkedYouthError&&linkedYouthId){
        // A foto oficial sempre se chama perfil.jpg: baixa direto, sem list()
        // a cada abertura da My Page (economiza egress e uma requisição).
        const {data:existingPhoto}=await client.storage.from('fju-fotos').download(linkedYouthId+'/perfil.jpg');
        registeredPhoto=existingPhoto||null;
      }
      const {data:signupPhoto}=registeredPhoto?{data:null}:await client.storage.from('fju-inscricoes-fotos').download(user.id+'/perfil.jpg');
      const photo=registeredPhoto||signupPhoto;
      if(current!==updateSequence||passwordRecovery)return;
      if(photo){
        clearHeaderAvatarObjectUrl();headerAvatarObjectUrl=URL.createObjectURL(photo);
        if(headerAvatar){headerAvatar.src=headerAvatarObjectUrl;headerAvatar.hidden=false;}
        if(headerGuest)headerGuest.hidden=true;
        if(cardPhoto){cardPhoto.src=headerAvatarObjectUrl;cardPhoto.hidden=false;}
      }
    }
    const churchGroup=await renderYouthSignup(user,verifiedAdmin,current);
    if(current!==updateSequence||passwordRecovery)return;
    // Creating a login is only an access request, not permission to use My Page.
    if(!verifiedAdmin&&!churchGroup){
      const {data:links,error:linkError}=await client.from('fju_vinculos_conta_jovem').select('jovem_id').eq('usuario_id',user.id).eq('ativo',true).limit(1);
      const {data:requests,error:requestError}=await client.rpc('fju_consultar_minha_inscricao');
      if(current!==updateSequence||passwordRecovery)return;
      const request=Array.isArray(requests)?requests[0]:requests;
      const allowed=!linkError&&!requestError&&Boolean(links?.length)&&request?.status==='aprovado';
      if(!allowed){
        const dashboard=byId('fju-youth-dashboard');if(dashboard)dashboard.hidden=true;
        const head=byId('fju-youth-subpage-head');if(head)head.hidden=true;
        for(const pane of ['profile','interactions','saved']){const node=byId('fju-youth-'+pane+'-pane');if(node)node.hidden=true;}
        const note=byId('fju-account-member-note');if(note)note.hidden=true;
        accountAccess.hidden=true;
        dialog.dataset.fjuAccountState='ready';
        showView('account');
        signupOpen.hidden=true;
        loginOpen.hidden=true;
        const signupSection=byId('fju-youth-signup');
        if(signupSection){
          myPage.append(signupSection);
          signupSection.hidden=false;
          signupSection.style.setProperty('display','block','important');
          signupSection.style.setProperty('visibility','visible','important');
        }
        // Keep the completion form visible in My Page for authenticated, unapproved users.
        const signup=byId('fju-youth-signup');
        if(signup){signup.hidden=false;signup.style.display='block';signup.style.visibility='visible';}
        // Do not render the youth dashboard before coordinator approval.
        setFeedback(request?.status==='rejeitado'?'Solicitação rejeitada. Fale com seu coordenador.':request?.status==='pendente'?'Solicitação recebida. Aguarde a aprovação do coordenador.':'Solicite acesso ao coordenador para liberar o My Page.');
        return;
      }
    }
    // Coordenadores autenticados recebem o acesso administrativo somente após validação de papel e polo.
    // Show administrative entry only after verified fju_perfis roles.
    const adminTile=byId('fju-youth-admin-tile');
    if(adminTile){
      adminTile.hidden=!verifiedAdmin;
      if(verifiedAdmin)adminTile.href='https://admin.fju.jp/';
      if(verifiedAdmin){
        const label=adminTile.querySelector('[data-fju-auth-i18n="youthAdmin"]');
        if(label){label.removeAttribute('data-fju-auth-i18n');label.textContent=profile.papel==='coordenador'?(lang()==='ja'?'コーディネーター管理画面':lang()==='en'?'Coordinator Panel':'Painel de Coordenador'):(lang()==='ja'?'全国管理画面':lang()==='en'?'National Panel':'Painel Nacional');}
      }
    }
    // Always expose the coordinator dashboard from the visible MY PAGE home.
    // This independent shortcut survives older/cached dashboard layouts on mobile.
    const hero=byId('fju-youth-dashboard');
    if(hero){
      let shortcut=byId('fju-my-page-admin-shortcut');
      if(!shortcut){
        shortcut=document.createElement('a');
        shortcut.id='fju-my-page-admin-shortcut';
        shortcut.href='https://admin.fju.jp/';
        shortcut.style.cssText='display:block!important;box-sizing:border-box;width:100%;margin:16px 0;padding:17px 18px;border-radius:15px;background:#173b76;color:#fff;text-align:center;font-size:16px;font-weight:800;text-decoration:none';
        shortcut.textContent='Painel do Coordenador →';
        hero.prepend(shortcut);
      }
      shortcut.hidden=!verifiedAdmin;
      shortcut.style.display=verifiedAdmin?'block':'none';
      // Coordenador: aviso claro quando há jovens do polo com ficha incompleta.
      let incomplete=byId('fju-my-page-incomplete-alert');
      if(verifiedAdmin&&profile?.papel==='coordenador'){
        // Em segundo plano: nunca segura nem interrompe a abertura da My Page.
        void (async()=>{try{
          const {data:comp,error:compError}=await client.rpc('fju_completude_fichas',{p_polo_id:null});
          if(current!==updateSequence||passwordRecovery)return;
          const rows=!compError&&Array.isArray(comp)?comp:[];
          const inc=rows.filter(x=>(x.faltando||[]).length),resp=rows.filter(x=>(x.faltando||[]).includes('Responsável'));
          if(inc.length){
            if(!incomplete){incomplete=document.createElement('a');incomplete.id='fju-my-page-incomplete-alert';incomplete.href='https://admin.fju.jp/?module=jovens';incomplete.style.cssText='display:block;box-sizing:border-box;width:100%;margin:12px 0 0;padding:15px 16px;border-radius:15px;background:#fff4dc;color:#7a4f00;border:2px solid #f0c060;font:700 15px/1.45 system-ui;text-decoration:none';}
            const words=lang()==='ja'?[`⚠️ 教会の青年${inc.length}人のプロフィールが未完成です`,resp.length?`（未成年${resp.length}人は保護者の連絡先なし）`:'','管理画面で確認する →']:lang()==='en'?[`⚠️ ${inc.length} youth in your church have incomplete records`,resp.length?` (${resp.length} minor(s) without guardian contact)`:'','Review in the panel →']:[`⚠️ ${inc.length} jovem(ns) do seu polo com ficha incompleta`,resp.length?` (${resp.length} menor(es) sem contato do responsável)`:'','Ver no painel →'];
            incomplete.replaceChildren(document.createTextNode(words[0]+words[1]),document.createElement('br'),Object.assign(document.createElement('span'),{textContent:words[2]}));
            shortcut.insertAdjacentElement('afterend',incomplete);incomplete.hidden=false;
          }else if(incomplete)incomplete.hidden=true;
        }catch(_){if(incomplete)incomplete.hidden=true;}})();
      }else if(incomplete)incomplete.hidden=true;
      // Coordenador: quem do polo criou a conta e ainda não confirmou o e-mail.
      let unconfirmed=byId('fju-my-page-unconfirmed-alert');
      if(verifiedAdmin&&profile?.papel==='coordenador'){
        void (async()=>{try{
          const {data:rows,error:rowsError}=await client.rpc('fju_contas_nao_confirmadas');
          if(current!==updateSequence||passwordRecovery)return;
          const list=!rowsError&&Array.isArray(rows)?rows:[];
          if(!list.length){if(unconfirmed)unconfirmed.hidden=true;return;}
          if(!unconfirmed){unconfirmed=document.createElement('div');unconfirmed.id='fju-my-page-unconfirmed-alert';unconfirmed.style.cssText='box-sizing:border-box;width:100%;margin:12px 0 0;padding:14px 16px;border-radius:15px;background:#fdecec;color:#7a1f1f;border:2px solid #f0a0a0;font:600 14px/1.5 system-ui';}
          const title=document.createElement('strong');title.style.display='block';
          title.textContent=lang()==='ja'?`✉️ メール未確認：${list.length}人（教会の青年に確認を伝えてください）`:lang()==='en'?`✉️ ${list.length} account(s) from your church have not confirmed their email`:`✉️ ${list.length} pessoa(s) do seu polo ainda não confirmaram o e-mail`;
          const ul=document.createElement('ul');ul.style.cssText='margin:8px 0 6px;padding-left:18px';
          for(const r of list){const li=document.createElement('li');li.textContent=(r.nome||'(sem nome)')+' — '+r.email;ul.append(li);}
          const tip=document.createElement('span');tip.style.cssText='display:block;font-weight:500;font-size:13px';
          tip.textContent=lang()==='ja'?'受信箱と迷惑メールを確認し、見つからなければログイン画面の「確認メールを再送」を使うよう伝えてください。':lang()==='en'?'Ask them to check inbox and spam, or tap "Resend confirmation email" on the login screen.':'Peça para olharem a caixa de entrada e o spam. Se não acharem, é só tocar em "Reenviar e-mail de confirmação" na tela de login. E-mail digitado errado: criar a conta de novo.';
          unconfirmed.replaceChildren(title,ul,tip);
          (byId('fju-my-page-incomplete-alert')||shortcut).insertAdjacentElement('afterend',unconfirmed);unconfirmed.hidden=false;
        }catch(_){if(unconfirmed)unconfirmed.hidden=true;}})();
      }else if(unconfirmed)unconfirmed.hidden=true;
      shortcut.textContent=lastRole==='national'?'Painel Nacional →':'Painel do Coordenador →';
      if(lastRole!=='national')void client.rpc('fju_sou_pastor').then(({data})=>{if(data===true&&current===updateSequence){shortcut.textContent='Painel do Pastor →';const pl=byId('fju-profile-admin-panel-link');if(pl)pl.textContent='Painel do Pastor';}}).catch(()=>{});
    }
    // Do not advertise unimplemented saved articles.
    const savedTile=dialog.querySelector('[data-fju-youth-panel="saved"]');
    if(savedTile)savedTile.hidden=true;
    accountAccess.hidden=!verifiedAdmin;
    byId('fju-account-member-note').hidden=true;
    const church=byId('fju-account-church');
    church.hidden=!churchName;
    if(churchName)byId('fju-account-church-name').textContent='FJU '+churchName;
    dialog.dataset.fjuAccountState='ready';
    showView('account');
    localize();
    preferredLanguageUI();
    syncYouthHero(verifiedAdmin,churchGroup);
    showYouthPane('');
    // Cadastro já aprovado: o aviso não precisa ficar na My Page para sempre.
    if(!verifiedAdmin&&byId('fju-youth-signup')?.dataset.concluido==='1')byId('fju-youth-signup').hidden=true;
    if(!verifiedAdmin)void setupYouthProfileCompletion();
    // Personal account settings stay separate from privileged administrative functions.
    const profilePane=byId('fju-youth-profile-pane');
    if(profilePane){
      let panelLink=byId('fju-profile-admin-panel-link');
      if(!panelLink){
        panelLink=document.createElement('a');
        panelLink.id='fju-profile-admin-panel-link';
        panelLink.href='https://admin.fju.jp/';
        panelLink.style.cssText='display:block;padding:15px 18px;margin:16px 0;border-radius:14px;background:#173b76;color:#fff;text-align:center;text-decoration:none;font-weight:700';
        profilePane.append(panelLink);
      }
      panelLink.hidden=!verifiedAdmin;
      panelLink.style.display=verifiedAdmin?'block':'none';
      panelLink.textContent=lastRole==='national'?'Painel Nacional':'Painel do Coordenador';
    }
    // Administrative roles use the standalone dashboard; never embed an iframe in MY PAGE.
    renderUnifiedCoordinatorPage(false);

  }catch(e){
    if(current!==updateSequence||passwordRecovery)return;
    // A post-login profile/RPC failure must not be mistaken for invalid credentials.
    // Keep the authenticated session and offer an explicit retry without a new signup.
    if(authenticated){
      dialog.dataset.fjuAccountState='ready';
      showView('account');
      signupOpen.hidden=true;
      loginOpen.hidden=true;
      accountAccess.hidden=true;
      const section=byId('fju-youth-signup');
      if(section){
        section.hidden=false;
        section.replaceChildren();
        const message=document.createElement('p');
        message.textContent='Não foi possível carregar sua solicitação. Sua conta já existe; não crie outra.';
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='Tentar carregar solicitação novamente';
        retry.addEventListener('click',()=>void loadAccount());
        section.append(message,retry);
      }
      setFeedback('Erro ao carregar cadastro: '+(e?.message||'Tente novamente.'),true);
      return;
    }
    lastRole='';preferredLanguageUser=null;
    renderHeaderAccount(null);
    showView('login');
    setFeedback(t('sessionError'),true);
  }
}
async function openAccount(){
  setFeedback();
  if(passwordRecovery){showDialog();showView('reset');return;}
  // loadAccount performs its synchronous identity/UI reset before its first await.
  // Only after that reset is in place may the modal become visible. This prevents
  // a persisted session from briefly exposing the previous user's National panel.
  const refresh=loadAccount({keepAccountVisible:Boolean(dialog?.open)});
  showDialog();
  await refresh;
}

for(const trigger of document.querySelectorAll('[data-fju-account-open]')){
  trigger.addEventListener('click',event=>{event.preventDefault();void openAccount();});
}
document.addEventListener('click',event=>{
  const target=event.target.closest('a[href="#my-page"]');
  if(!target)return;
  event.preventDefault();
  void openAccount();
});
for(const tile of dialog.querySelectorAll('[data-fju-youth-panel]')){
 tile.addEventListener('click',()=>showYouthPane(tile.dataset.fjuYouthPanel));
}
byId('fju-youth-back').addEventListener('click',()=>showYouthPane());
byId('fju-account-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{
  if(event.target===dialog)dialog.close();
});
const fjuStrongPassword=p=>String(p||'').length>=8&&/[A-Za-z]/.test(p)&&/\d/.test(p);
function fjuAddPasswordEyes(root=document){
 for(const input of root.querySelectorAll('input[type="password"]')){
  if(input.dataset.fjuEye)continue;input.dataset.fjuEye='1';
  const wrap=document.createElement('span');wrap.style.cssText='position:relative;display:block;width:100%';
  input.parentNode.insertBefore(wrap,input);wrap.append(input);
  input.style.paddingRight='48px';input.style.boxSizing='border-box';input.style.width='100%';
  const eye=document.createElement('button');eye.type='button';eye.textContent='👁';eye.setAttribute('aria-label',t('showPassword'));
  eye.style.cssText='position:absolute;right:6px;top:50%;transform:translateY(-50%);width:38px;height:38px;border:0;border-radius:9px;background:transparent;font-size:18px;cursor:pointer;padding:0;margin:0';
  eye.addEventListener('click',()=>{const show=input.type==='password';input.type=show?'text':'password';eye.textContent=show?'🙈':'👁';eye.setAttribute('aria-label',t(show?'hidePassword':'showPassword'));});
  wrap.append(eye);
 }
}
fjuAddPasswordEyes(dialog);setTimeout(()=>fjuAddPasswordEyes(dialog),1500);
const resendConfirm=document.createElement('button');resendConfirm.type='button';resendConfirm.className='fju-account-secondary';resendConfirm.hidden=true;
loginForm.append(resendConfirm);
resendConfirm.addEventListener('click',async()=>{
 const email=byId('fju-account-login-email').value.trim();if(!email)return;
 resendConfirm.disabled=true;
 try{const {error}=await client.auth.resend({type:'signup',email,options:{emailRedirectTo:window.location.origin+window.location.pathname}});if(error)throw error;setFeedback(t('resendSent'));resendConfirm.hidden=true;}
 catch(e){setFeedback(t('resendError'),true);}
 finally{resendConfirm.disabled=false;}
});
loginForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=byId('fju-account-login-button');
  submit.disabled=true;
  setFeedback(t('loggingIn'));
  try{
    const {error}=await client.auth.signInWithPassword({
      email:byId('fju-account-login-email').value.trim(),
      password:byId('fju-account-login-password').value
    });
    if(error)throw error;
    loginForm.reset();resendConfirm.hidden=true;
    // The SIGNED_IN auth listener performs one deferred account load after
    // Supabase releases its internal auth lock. Do not race it with a second load.
  }catch(e){
    // Mantém o e-mail digitado; limpa só a senha.
    byId('fju-account-login-password').value='';
    showView('login');
    loginForm.hidden=false;
    signupOpen.hidden=true;
    loginOpen.hidden=true;
    const notConfirmed=e?.code==='email_not_confirmed'||/email not confirmed/i.test(e?.message||'');
    resendConfirm.textContent=t('resendConfirm');resendConfirm.hidden=!notConfirmed;
    setFeedback(t(notConfirmed?'emailNotConfirmed':'loginError'),true);
    byId('fju-account-login-password').focus();
  }finally{submit.disabled=false;}
});
byId('fju-account-forgot-open').addEventListener('click',()=>{
  setFeedback();
  byId('fju-account-forgot-email').value=byId('fju-account-login-email').value;
  showView('forgot');
});
byId('fju-account-back-login').addEventListener('click',()=>{setFeedback();showView('login');});
forgotForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=byId('fju-account-forgot-button');
  button.disabled=true;
  setFeedback(t('recovering'));
  try{
    const {error}=await client.auth.resetPasswordForEmail(
      byId('fju-account-forgot-email').value.trim(),
      {redirectTo:window.location.origin+window.location.pathname}
    );
    if(error)throw error;
    setFeedback(t('recoverySent'));
  }catch(e){setFeedback(t('recoveryError'),true);}
  finally{button.disabled=false;}
});
resetForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=byId('fju-account-reset-button');
  const pwd=byId('fju-account-new-password').value;
  if(!fjuStrongPassword(pwd)||pwd!==byId('fju-account-confirm-password').value){
    setFeedback(t('passwordMismatch'),true);return;
  }
  button.disabled=true;
  setFeedback(t('updatingPassword'));
  try{
    const {error}=await client.auth.updateUser({password:pwd});
    if(error)throw error;
    passwordRecovery=false;
    resetForm.reset();
    await client.auth.signOut();
    authenticated=false;userEmail='';lastRole='';activeUserId='';
    renderHeaderAccount(null);
    showView('login');
    setFeedback(t('passwordUpdated'));
  }catch(e){setFeedback(t('passwordUpdateError'),true);}
  finally{button.disabled=false;}
});
function resetProfilePassword(){
 profilePasswordForm?.reset();
 if(profilePasswordForm)profilePasswordForm.hidden=true;
 if(profilePasswordToggle)profilePasswordToggle.setAttribute('aria-expanded','false');
 if(profilePasswordStatus)profilePasswordStatus.textContent='';
}
profilePasswordToggle?.addEventListener('click',()=>{
 if(!profilePasswordForm)return;
 const willOpen=profilePasswordForm.hidden;
 profilePasswordForm.hidden=!willOpen;
 profilePasswordToggle.setAttribute('aria-expanded',String(willOpen));
 if(willOpen)byId('fju-profile-password-new')?.focus();
 else profilePasswordForm.reset();
 profilePasswordStatus.textContent='';
});
profilePasswordForm?.addEventListener('submit',async event=>{
 event.preventDefault();
 const newPassword=byId('fju-profile-password-new').value;
 const confirmPassword=byId('fju-profile-password-confirm').value;
 const saveButton=byId('fju-profile-password-save');
 if(!fjuStrongPassword(newPassword)||newPassword!==confirmPassword){
  profilePasswordStatus.textContent=t('passwordMismatch');
  return;
 }
 saveButton.disabled=true;
 profilePasswordStatus.textContent=t('updatingPassword');
 try{
  const {error}=await client.auth.updateUser({password:newPassword});
  if(error)throw error;
  resetProfilePassword();
  profilePasswordStatus.textContent=t('profilePasswordSaved');
 }catch(e){
  profilePasswordStatus.textContent=t('profilePasswordFailed');
 }finally{saveButton.disabled=false;}
});
byId('fju-account-logout').addEventListener('click',async()=>{
  resetProfilePassword();
  try{
    await client.auth.signOut();
    authenticated=false;userEmail='';lastRole='';activeUserId='';preferredLanguageUser=null;
    renderHeaderAccount(null);
    renderUnifiedCoordinatorPage(false);
    showView('login');
    setFeedback(t('signedOut'));
  }catch(e){setFeedback(t('sessionError'),true);}
});
// Secure one-time handoff: the admin app receives a short-lived ticket, never the user's JWT.
document.addEventListener('click',async event=>{
 const link=event.target?.closest?.('a[href]');
 if(!link)return;
 let destination;
 try{destination=new URL(link.href,location.href)}catch(_){return}
 if(!['https://admin.fju.jp','https://fju-connect-admin.vercel.app'].includes(destination.origin))return;
 event.preventDefault();
 if(!authenticated||!activeUserId){setFeedback('Sua sessão não está confirmada. Entre novamente.',true);return;}
 try{
  const {data:{session},error:sessionError}=await client.auth.getSession();
  if(sessionError)throw sessionError;
  if(!session?.access_token||session.user?.id!==activeUserId)throw new Error('A sessão mudou. Entre novamente no My Page.');
  if(!['national','coordinator'].includes(lastRole))throw new Error('Esta conta não possui acesso administrativo.');
  const {data,error}=await client.functions.invoke('fju-admin-handoff',{body:{action:'create'}});
  if(error)throw error;
  if(!data?.ticket)throw new Error('Não foi possível gerar a autorização segura.');
  location.assign('https://admin.fju.jp/?fju_handoff='+encodeURIComponent(data.ticket));
 }catch(error){
  setFeedback('Não foi possível abrir o painel: '+(error?.message||'tente novamente.'),true);
 }
},true);
client.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_IN'&&session?.user?.id&&session.user.id!==activeUserId){
    updateSequence++;authenticated=false;userEmail='';lastRole='member';preferredLanguageUser=null;
    localize();
    clearHeaderAvatarObjectUrl();renderHeaderAccount(null);
    const cardPhoto=byId('fju-member-card-photo');if(cardPhoto){cardPhoto.hidden=true;cardPhoto.removeAttribute('src');}
    const heroPhoto=byId('fju-youth-hero-photo');if(heroPhoto){heroPhoto.hidden=true;heroPhoto.removeAttribute('src');}
    const heroFallback=byId('fju-youth-hero-fallback');if(heroFallback)heroFallback.hidden=false;
    accountAccess.hidden=true;
    const nationalDashboard=byId('fju-national-full-dashboard');if(nationalDashboard)nationalDashboard.style.display='none';
    renderUnifiedCoordinatorPage(false);
    // Supabase auth callbacks run while its internal auth lock is held. Defer
    // all session/profile queries until the callback has returned; otherwise
    // getUser() inside loadAccount can race or deadlock during repeated logins.
    const keepAccountVisible=Boolean(dialog?.open);
    setTimeout(()=>{
      if(session?.user?.id!==activeUserId){
        void loadAccount({keepAccountVisible});
      }
    },0);
    return;
  }
  if(event==='PASSWORD_RECOVERY'){
    passwordRecovery=true;
    showDialog();
    showView('reset');
    return;
  }
  if(event==='SIGNED_OUT'){
    resetProfilePassword();
    passwordRecovery=false;
    updateSequence++;
    authenticated=false;userEmail='';lastRole='member';activeUserId='';preferredLanguageUser=null;
    localize();
    renderHeaderAccount(null);
    showView('login');
    localize();
  }
  // SIGNED_IN for a different user is handled above; same-user sign-in is
  // already handled by the login submit handler.
});
localeSelect?.addEventListener('change',()=>{localize();if(preferredLanguageUser)preferredLanguageUI();});
renderHeaderAccount(null);
localize();
// Evita duas verificações de sessão simultâneas e abre cadastro direto.
const initialParams=new URLSearchParams(window.location.search);
const returnTicket=initialParams.get('fju_return');
if(returnTicket){
  // Ticket de uso único: restaura a sessão administrativa no domínio oficial do My Page.
  const cleanUrl=new URL(window.location.href);
  cleanUrl.searchParams.delete('fju_return');
  history.replaceState({},'',cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
  dialog.dataset.fjuAccountState='checking';
  showDialog();
  void (async()=>{
    try{
      const {data,error}=await client.functions.invoke('fju-admin-handoff',{body:{action:'exchange',ticket:returnTicket}});
      if(error)throw error;
      if(!data?.token_hash)throw new Error('A autorização de retorno expirou ou já foi utilizada.');
      const {data:verified,error:verifyError}=await client.auth.verifyOtp({token_hash:data.token_hash,type:'magiclink'});
      if(verifyError)throw verifyError;
      // Prevent the auth listener from starting a duplicate load for this same verified user.
      activeUserId=verified?.user?.id||'';
      await loadAccount({keepAccountVisible:true});
      if(!authenticated)throw new Error('A sessão foi confirmada, mas não foi possível carregar seu perfil.');
      // After returning from the admin panel, keep the My Page home open and
      // bring the signed-in coordinator's own polo card into view.
      const focusOwnPoloCard=()=>{
        const dashboard=byId('fju-youth-dashboard');
        const poloLabel=(byId('fju-youth-hero-polo')?.textContent||byId('fju-account-church-name')?.textContent||'').trim();
        if(!dashboard||!poloLabel)return false;
        const normalize=value=>String(value||'').replace(/\\s+/g,' ').trim().toLocaleLowerCase();
        const target=normalize(poloLabel);
        const leaves=[...dashboard.querySelectorAll('*')].filter(node=>node.children.length===0&&normalize(node.textContent)===target);
        const match=leaves.find(node=>node.closest('article,[class*="card"],[class*="polo"],section'))||leaves[0];
        if(!match)return false;
        const card=match.closest('article,[class*="card"],[class*="polo"],section')||match;
        card.scrollIntoView({behavior:'smooth',block:'center'});
        return true;
      };
      if(!focusOwnPoloCard()){
        const dashboard=byId('fju-youth-dashboard');
        dashboard?.scrollIntoView({behavior:'smooth',block:'start'});
        const observer=new MutationObserver(()=>{
          if(focusOwnPoloCard())observer.disconnect();
        });
        if(dashboard)observer.observe(dashboard,{childList:true,subtree:true,characterData:true});
        window.setTimeout(()=>observer.disconnect(),5000);
      }
    }catch(error){
      dialog.dataset.fjuAccountState='ready';
      showView('login');
      setFeedback('Não foi possível retornar ao My Page com segurança: '+(error?.message||'entre novamente.'),true);
    }
  })();
}else if(initialParams.get('cadastro')==='1'){
  void (async()=>{
    showDialog();
    await loadAccount();
    if(!authenticated && !passwordRecovery){
      if(initialParams.get('tipo')==='coordenador'){signupGroup.value='FJU';signupGroup.closest('label')?.setAttribute('hidden','');signupGroup.style.display='none';}
      signupFeedback();
      showView('signup');
      await loadSignupPolos();
    }
  })();
}else{
  // Avoid background role rendering at startup; validate only when My Page opens.
  dialog.dataset.fjuAccountState='checking';
}


/* Self-service youth profile editing: all personal and complementary fields, submitted for polo approval. */
async function setupYouthProfileEdit(){
 const pane=byId('fju-youth-profile-pane');if(!pane)return;
 const request=++youthProfileLoadSequence;
 let root=byId('fju-youth-profile-edit');
 if(!root){
  root=document.createElement('section');root.id='fju-youth-profile-edit';
  const style=document.createElement('style');style.id='fju-youth-edit-styles';style.textContent=`
   #fju-youth-profile-edit{box-sizing:border-box!important;width:100%!important;max-width:760px!important;margin:16px auto!important;padding:22px!important;background:linear-gradient(155deg,#f8faff 0%,#fff 100%)!important;color:#192b4d!important;border:1px solid #d9e3f1!important;border-radius:22px!important;box-shadow:0 8px 28px rgba(20,42,82,.07)!important;font-family:inherit!important}
   #fju-youth-profile-edit h3{margin:0 0 8px!important;font-size:23px!important;line-height:1.25!important;font-weight:800!important;letter-spacing:-.025em!important;color:#192b4d!important}
   #fju-youth-profile-edit>p{margin:0 0 22px!important;color:#667895!important;font-size:14px!important;line-height:1.6!important}
   #fju-youth-edit-form{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:20px 15px!important}
   #fju-youth-edit-form .fju-edit-section{grid-column:1/-1!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:18px 14px!important;margin:0!important;padding:18px!important;border:1px solid #e1e8f2!important;border-radius:16px!important;background:rgba(255,255,255,.82)!important;min-width:0!important}
   #fju-youth-edit-form .fju-edit-section-title{grid-column:1/-1!important;margin:0!important;padding:0 0 10px!important;border-bottom:1px solid #e9eef6!important;color:#243d6b!important;font-size:16px!important;font-weight:800!important}
   #fju-youth-edit-form label{display:flex!important;flex-direction:column!important;gap:8px!important;min-width:0!important;margin:0!important;color:#233b63!important;font-size:14px!important;font-weight:700!important;line-height:1.4!important}
   #fju-youth-edit-form input,#fju-youth-edit-form select,#fju-youth-edit-form textarea{box-sizing:border-box!important;display:block!important;width:100%!important;min-width:0!important;min-height:52px!important;padding:13px 15px!important;border:1px solid #cbd8e9!important;border-radius:13px!important;background:#fff!important;background-image:none!important;color:#1b3155!important;-webkit-text-fill-color:#1b3155!important;font-family:inherit!important;font-size:17px!important;font-weight:500!important;line-height:1.4!important;box-shadow:none!important;outline:none!important}
   #fju-youth-edit-form textarea{min-height:110px!important;resize:vertical!important;line-height:1.55!important}
   #fju-youth-edit-form input::placeholder,#fju-youth-edit-form textarea::placeholder{color:#9aa8bd!important;-webkit-text-fill-color:#9aa8bd!important}
   #fju-youth-edit-form input:focus,#fju-youth-edit-form select:focus,#fju-youth-edit-form textarea:focus{border-color:#7295d0!important;box-shadow:0 0 0 3px rgba(49,93,155,.12)!important;background:#fff!important}
   #fju-youth-edit-form [data-marriage-wrap][hidden]{display:none!important}
   #fju-youth-edit-form .fju-edit-full{grid-column:1/-1!important}
   #fju-youth-edit-form .fju-edit-altar{display:flex!important;flex-direction:row!important;align-items:center!important;gap:12px!important;grid-column:1/-1!important;padding:14px 16px!important;border:1px solid #cbd8e9!important;border-radius:13px!important;background:#f8faff!important;font-size:15px!important;font-weight:700!important}
   #fju-youth-edit-form .fju-edit-altar input{appearance:auto!important;-webkit-appearance:checkbox!important;width:22px!important;height:22px!important;min-width:22px!important;min-height:22px!important;margin:0!important;padding:0!important;accent-color:#253b75!important}
   #fju-youth-edit-form .fju-edit-projects{grid-column:1/-1!important;min-width:0!important;margin:0!important;padding:14px 16px!important;border:1px solid #cbd8e9!important;border-radius:13px!important;background:#fff!important}
   #fju-youth-edit-form .fju-edit-projects legend{padding:0 6px!important;color:#233b63!important;font-size:14px!important;font-weight:800!important}
   #fju-youth-edit-form .fju-edit-project-options{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px 14px!important}
   #fju-youth-edit-form .fju-language-field{grid-column:1/-1!important;display:flex!important;flex-direction:column!important;gap:8px!important;min-width:0!important}
   #fju-youth-edit-form .fju-language-label{color:#233b63!important;font-size:14px!important;font-weight:700!important}
   #fju-youth-edit-form .fju-language-dropdown{width:100%!important;min-width:0!important;border:1px solid #cbd8e9!important;border-radius:13px!important;background:#fff!important;overflow:hidden!important}
   #fju-youth-edit-form .fju-language-dropdown summary{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;min-height:52px!important;padding:13px 15px!important;list-style:none!important;cursor:pointer!important;color:#1b3155!important;font-size:16px!important;font-weight:600!important}
   #fju-youth-edit-form .fju-language-dropdown summary::-webkit-details-marker{display:none!important}
   #fju-youth-edit-form .fju-language-dropdown[open] summary{border-bottom:1px solid #e1e8f2!important;background:#f8faff!important}
   #fju-youth-edit-form .fju-language-dropdown [data-language-options]{padding:12px!important;max-height:260px!important;overflow-y:auto!important;grid-template-columns:1fr!important}

   #fju-youth-edit-form .fju-edit-project-option{display:flex!important;flex-direction:row!important;align-items:center!important;gap:10px!important;padding:9px 10px!important;border:1px solid #e1e8f2!important;border-radius:10px!important;background:#f8faff!important;font-size:15px!important;font-weight:650!important;cursor:pointer!important}
   #fju-youth-edit-form .fju-edit-project-option input{appearance:auto!important;-webkit-appearance:checkbox!important;display:inline-block!important;flex:0 0 22px!important;width:22px!important;height:22px!important;min-width:22px!important;min-height:22px!important;margin:0!important;padding:0!important;pointer-events:auto!important;position:relative!important;z-index:1!important;accent-color:#253b75!important}
   #fju-youth-edit-form .fju-edit-project-option{position:relative!important;z-index:1!important;pointer-events:auto!important;touch-action:manipulation!important}
   #fju-youth-edit-form .fju-language-dropdown{position:relative!important;z-index:2!important;overflow:visible!important;pointer-events:auto!important}
   #fju-youth-edit-form .fju-language-dropdown summary{position:relative!important;z-index:3!important;pointer-events:auto!important;touch-action:manipulation!important}
   #fju-youth-edit-form .fju-language-dropdown [data-language-options]{position:relative!important;z-index:4!important;pointer-events:auto!important;overscroll-behavior:contain!important;-webkit-overflow-scrolling:touch!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-option-mark{display:inline-grid!important;place-items:center!important;min-width:34px!important;min-height:34px!important;padding:0 8px!important;border-radius:9px!important;font-size:10px!important;font-weight:850!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--help{background:#f5cf32!important;color:#171717!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--culture{background:#ed8124!important;color:#171717!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--sport{background:#269b55!important;color:#fff!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--media{background:#173b70!important;color:#fff!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--bjj{background:#d3232a!important;color:#fff!important}
   #fju-youth-edit-form .fju-edit-project-option .fju-project-mark--uniforca{background:#d99a16!important;color:#171717!important}
   #fju-youth-edit-form .fju-edit-project-option input{appearance:auto!important;-webkit-appearance:checkbox!important;width:22px!important;height:22px!important;min-width:22px!important;min-height:22px!important;margin:0!important;padding:0!important;accent-color:#253b75!important}
   #fju-youth-edit-form .fju-edit-actions{grid-column:1/-1!important;display:flex!important;gap:12px!important;flex-wrap:wrap!important;margin-top:2px!important}
   #fju-youth-edit-form button{flex:1 1 220px!important;min-height:54px!important;margin:0!important;padding:14px 20px!important;border:0!important;border-radius:14px!important;background:#263f7d!important;color:#fff!important;font-size:16px!important;font-weight:800!important;cursor:pointer!important;box-shadow:0 5px 14px rgba(34,61,120,.15)!important}
   #fju-youth-edit-form button:disabled{opacity:.55!important;cursor:not-allowed!important}
   #fju-youth-edit-status{margin:14px 0 0!important;padding:0 2px!important;color:#315078!important;font-size:14px!important;line-height:1.55!important}
   @media(max-width:600px){
    #fju-youth-profile-edit{padding:16px!important;border-radius:18px!important}
    #fju-youth-profile-edit h3{font-size:21px!important}
    #fju-youth-edit-form{grid-template-columns:1fr!important;gap:15px!important}
    #fju-youth-edit-form .fju-edit-section{grid-template-columns:1fr!important;gap:15px!important;padding:15px!important}
    #fju-youth-edit-form .fju-edit-section-title,#fju-youth-edit-form .fju-edit-full{grid-column:1!important}
    #fju-youth-edit-form input,#fju-youth-edit-form select,#fju-youth-edit-form textarea{min-height:54px!important;font-size:17px!important}
    #fju-youth-edit-form .fju-edit-actions{flex-direction:column!important}
    #fju-youth-edit-form button{width:100%!important;flex-basis:auto!important}
    #fju-youth-edit-form .fju-edit-project-options{grid-template-columns:1fr!important;gap:8px!important}
    #fju-youth-edit-form .fju-language-dropdown summary{min-height:54px!important}
    #fju-youth-edit-form .fju-edit-project-option{box-sizing:border-box;width:100%!important;min-height:48px!important;padding:8px 12px!important}
   }
  `;document.head.append(style);
  root.innerHTML=`
   <h3>Minha ficha FJU</h3>
   <p>Confira e atualize seus dados pessoais, estado civil e informações da sua trajetória na FJU. As alterações serão salvas diretamente na sua ficha.</p>
   <form id="fju-youth-edit-form">
    <section class="fju-edit-section">
     <h4 class="fju-edit-section-title">Dados pessoais</h4>
     <label class="fju-edit-full">Nome completo<input name="nome_completo" type="text" maxlength="180" autocomplete="name" required></label>
     <label>Data de nascimento<input name="nascimento" type="date"></label>
     <label>Telefone<input name="telefone" type="tel" maxlength="50" autocomplete="tel"></label>
     <label>Nacionalidade<select name="nacionalidade_iso2"><option value="">Selecione</option><option value="BR">🇧🇷 Brasil</option><option value="JP">🇯🇵 Japão</option><option value="PH">🇵🇭 Filipinas</option><option value="PE">🇵🇪 Peru</option><option value="BO">🇧🇴 Bolívia</option><option value="PY">🇵🇾 Paraguai</option><option value="AR">🇦🇷 Argentina</option><option value="CO">🇨🇴 Colômbia</option><option value="VE">🇻🇪 Venezuela</option><option value="US">🇺🇸 Estados Unidos</option><option value="CN">🇨🇳 China</option><option value="KR">🇰🇷 Coreia do Sul</option><option value="VN">🇻🇳 Vietnã</option><option value="ID">🇮🇩 Indonésia</option><option value="NP">🇳🇵 Nepal</option><option value="IN">🇮🇳 Índia</option><option value="LK">🇱🇰 Sri Lanka</option><option value="MM">🇲🇲 Mianmar</option><option value="TH">🇹🇭 Tailândia</option><option value="PK">🇵🇰 Paquistão</option><option value="BD">🇧🇩 Bangladesh</option><option value="GB">🇬🇧 Reino Unido</option><option value="FR">🇫🇷 França</option><option value="DE">🇩🇪 Alemanha</option><option value="PT">🇵🇹 Portugal</option><option value="ES">🇪🇸 Espanha</option><option value="MX">🇲🇽 México</option><option value="NG">🇳🇬 Nigéria</option><option value="GH">🇬🇭 Gana</option><option value="NL">🇳🇱 Países Baixos</option><option value="CD">🇨🇩 Congo</option></select></label>
     <label>Sexo<select name="sexo"><option value="">Selecione</option><option value="masculino">Masculino</option><option value="feminino">Feminino</option></select></label>
     <label data-guardian-field>Contato do responsável (pai, mãe ou responsável)<input name="contato_responsavel" maxlength="200" placeholder="Nome e telefone"><small data-guardian-note style="font-weight:400;opacity:.8">Recomendado para menores de 18 anos. Ajuda a FJU em caso de emergência nos eventos.</small></label>
     <label>Estado civil<select name="estado_civil"><option value="nao_informado">Não informado</option><option value="solteiro">Solteiro(a)</option><option value="casado">Casado(a)</option></select></label>
     <label data-marriage-wrap>Data do casamento<input name="data_casamento" type="date"></label>
     <label class="fju-edit-full">Endereço no Japão<textarea name="endereco" rows="2" maxlength="350" autocomplete="street-address" placeholder="Digite seu endereço completo"></textarea></label>
     <div class="fju-edit-full fju-language-field"><span class="fju-language-label">Idiomas que fala</span><details class="fju-language-dropdown"><summary><span data-language-summary>Selecione os idiomas</span><span aria-hidden="true">⌄</span></summary><div data-language-options class="fju-edit-project-options"></div></details></div>
    </section>
    <section class="fju-edit-section">
     <h4 class="fju-edit-section-title">Trajetória espiritual e FJU</h4>
     <label>Data do batismo nas águas<input name="batismo_aguas" type="date"></label>
     <label style="display:flex;gap:9px;align-items:center"><input name="batizado_espirito_santo" type="checkbox" style="width:20px;height:20px"> Sou batizado(a) com o Espírito Santo</label>
     <label data-spirit-date hidden>Data do batismo com o Espírito Santo (opcional)<input name="batismo_espirito_santo" type="date"></label>
     <label data-rank-field="cpo" hidden>Início no CPO<input name="inicio_cpo" type="date"></label>
     <label data-rank-field="colaborador" hidden>Início como Colaborador<input name="inicio_colaborador" type="date"></label>
     <label data-rank-field="obreiro" hidden>Início na Obra de Deus<input name="inicio_obra" type="date"></label>
     <label class="fju-edit-full" data-rank-field="coordenador" hidden>Quando começou a cuidar da FJU<input name="inicio_coordenacao_fju" type="date"></label>
    </section>
    <section class="fju-edit-section">
     <h4 class="fju-edit-section-title">Projetos e informações adicionais</h4>
     <fieldset class="fju-edit-full fju-edit-projects"><legend>Projetos dos quais participa</legend><div data-project-options></div></fieldset>
     <label class="fju-edit-full fju-edit-altar"><input name="deseja_obra_altar" type="checkbox"> Tenho interesse em servir ao Altar</label>
     <label class="fju-edit-full">Meu testemunho<textarea name="testemunho" rows="5" maxlength="10000" placeholder="Compartilhe seu testemunho"></textarea></label>
     <label class="fju-edit-full">Observações adicionais<textarea name="observacoes" rows="3" maxlength="3000" placeholder="Informações complementares"></textarea></label>
    </section>
    <div class="fju-edit-actions"><button type="submit">Salvar minha ficha</button></div>
   </form><p id="fju-youth-edit-status" role="status"></p>`;
  pane.prepend(root);
  const form=root.querySelector('form');
  form.__fjuEditedDuringLoad=new Set();
  form.addEventListener('input',event=>{if(event.target?.name)form.__fjuEditedDuringLoad.add(event.target.name);});
  form.addEventListener('change',event=>{if(event.target?.name)form.__fjuEditedDuringLoad.add(event.target.name);});
  const projectOptions=form.querySelector('[data-project-options]');projectOptions.className='fju-edit-project-options';
  const projectItems=[['HELP','HELP','fju-project-mark--help'],['Cultura','CUL','fju-project-mark--culture'],['Esporte','ESP','fju-project-mark--sport'],['Mídia','MID','fju-project-mark--media'],['FJU BJJ','BJJ','fju-project-mark--bjj'],['Uniforça','UNI','fju-project-mark--uniforca']];
  for(const [project,short,markClass] of projectItems){
   const label=document.createElement('label');label.className='fju-edit-project-option';
   const check=document.createElement('input');check.type='checkbox';check.name='projetos';check.value=project;
   const mark=document.createElement('span');mark.className='fju-project-option-mark '+markClass;mark.setAttribute('aria-hidden','true');mark.textContent=short;
   const name=document.createElement('span');name.textContent=project;
   label.append(check,mark,name);projectOptions.append(label);
  }
  const languageOptions=form.querySelector('[data-language-options]');
  const languages=['Português','Japonês','Inglês','Espanhol','Tagalog','Hindi','Nepali','Indonésio','Birmanês','Cingalês','Coreano','Chinês','Vietnamita','Tailandês','Outros'];
  const languageSummary=form.querySelector('[data-language-summary]');
  const updateLanguageSummary=()=>{
   const chosen=[...form.querySelectorAll('input[name="idiomas"]:checked')].map(x=>x.value);
   languageSummary.textContent=chosen.length?chosen.join(', '):'Selecione os idiomas';
  };
  for(const language of languages){
   const label=document.createElement('label');label.className='fju-edit-project-option';
   const check=document.createElement('input');check.type='checkbox';check.name='idiomas';check.value=language;
   check.addEventListener('change',updateLanguageSummary);
   label.append(check,document.createTextNode(language));languageOptions.append(label);
  }
  const spiritCheck=form.elements.batizado_espirito_santo,spiritDate=form.querySelector('[data-spirit-date]');
  spiritCheck.addEventListener('change',()=>{spiritDate.hidden=!spiritCheck.checked;if(!spiritCheck.checked)form.elements.batismo_espirito_santo.value='';});
  form.elements.estado_civil.addEventListener('change',()=>{marriageWrap.hidden=form.elements.estado_civil.value!=='casado';});
  form.addEventListener('submit',async event=>{
   event.preventDefault();const button=form.querySelector('button'),status=byId('fju-youth-edit-status');
   const data=Object.fromEntries(new FormData(form)),selectedProjects=Array.from(form.querySelectorAll('input[name="projetos"]:checked'),input=>String(input.value).trim()).filter(Boolean),projects=JSON.parse(JSON.stringify(selectedProjects)),languages=Array.from(form.querySelectorAll('input[name="idiomas"]:checked'),input=>String(input.value));
   if(data.estado_civil==='casado'&&!data.data_casamento){status.textContent='Informe a data do casamento.';return;}
   if(data.estado_civil!=='casado')data.data_casamento='';
   if(!String(data.nome_completo||'').trim()){status.textContent='Informe seu nome completo.';return;}
   if(projects.length>5){status.textContent='Selecione no máximo 5 projetos.';return;}
   const payload={nome_completo:String(data.nome_completo).trim(),telefone:data.telefone||'',nacionalidade_iso2:data.nacionalidade_iso2||'',idiomas:languages,deseja_obra_altar:form.elements.deseja_obra_altar.checked,...(data.sexo?{sexo:data.sexo}:{}),nascimento:data.nascimento||'',estado_civil:data.estado_civil||'nao_informado',data_casamento:data.data_casamento||'',endereco:data.endereco||'',batismo_aguas:data.batismo_aguas||'',contato_responsavel:data.contato_responsavel||'',batizado_espirito_santo:form.elements.batizado_espirito_santo.checked,batismo_espirito_santo:form.elements.batizado_espirito_santo.checked?(data.batismo_espirito_santo||''):'',...(form.querySelector('[data-rank-field="cpo"]').hidden?{}:{inicio_cpo:data.inicio_cpo||''}),...(form.querySelector('[data-rank-field="colaborador"]').hidden?{}:{inicio_colaborador:data.inicio_colaborador||''}),...(form.querySelector('[data-rank-field="obreiro"]').hidden?{}:{inicio_obra:data.inicio_obra||''}),...(form.querySelector('[data-rank-field="coordenador"]').hidden?{}:{inicio_coordenacao_fju:data.inicio_coordenacao_fju||''}),projetos:projects,testemunho:data.testemunho||'',observacoes:data.observacoes||''};
   button.disabled=true;
   status.textContent='Enviando sua ficha…';
   try{
    const {error}=await client.rpc('fju_salvar_meu_perfil',{p_dados:payload});
    if(error)throw error;
    status.textContent='Sua ficha foi atualizada com sucesso.';
    void setupYouthProfileCompletion();
   }catch(e){
    status.textContent='Não foi possível salvar sua ficha: '+(e?.message||'Tente novamente.');
   }finally{button.disabled=false;}
  });
 }
 const form=root.querySelector('form');
 const marriageWrap=form.querySelector('[data-marriage-wrap]');
 const editedDuringLoad=form.__fjuEditedDuringLoad||new Set();
 form.__fjuEditedDuringLoad=editedDuringLoad;
 // Keep the fields visible while loading; only the save action stays disabled
 // until every existing value has been retrieved successfully.
 root.hidden=false;
 const unlockControls=()=>{
  const saveButton=form.querySelector('button[type="submit"]');
  if(saveButton)saveButton.disabled=false;
 };
 // Keep every field editable while the existing values load. If the user starts typing,
 // hydration below will preserve that field instead of overwriting their input.
 const saveButton=form.querySelector('button[type="submit"]');
 if(saveButton)saveButton.disabled=true;
 const status=byId('fju-youth-edit-status');
 let records,complements;
 const withTimeout=(promise,stage)=>Promise.race([
  promise,
  new Promise((_,reject)=>setTimeout(()=>reject(new Error('Tempo esgotado ao '+stage+'.')),15000))
 ]);
 try{
  if(!activeUserId)throw new Error('Sessão não confirmada. Entre novamente na sua conta.');
  status.textContent='Carregando sua ficha…';
  const result=await withTimeout(client.rpc('fju_ler_meu_perfil'),'carregar sua ficha');
  if(request!==youthProfileLoadSequence)return;
  if(result?.error)throw result.error;
  if(!result?.data?.ficha)throw new Error('Ficha vinculada não encontrada.');
  records=result.data.ficha;
  complements=result.data.complementos||{};
  const rank=String(records.patente||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().toLowerCase();
  for(const node of root.querySelectorAll('[data-rank-field]')){
   const eligible=node.dataset.rankField===rank;
   node.hidden=!eligible;
   const input=node.querySelector('input');
   if(input)input.disabled=!eligible;
  }
 }catch(loadError){
  if(request!==youthProfileLoadSequence)return;
  status.textContent='Não foi possível carregar sua ficha: '+(loadError?.message||'Erro inesperado')+'. Seus dados estão protegidos; tente novamente.';
  root.hidden=false;
  return;
 }
 status.textContent='Dados recebidos do banco. Preenchendo os campos…';
 try{
 const extra=complements||{};
 const values={nome_completo:records.nome_completo||'',telefone:records.telefone,nacionalidade_iso2:records.nacionalidade_iso2,nascimento:records.nascimento,endereco:records.endereco,batismo_aguas:records.batismo_aguas,batismo_espirito_santo:records.batismo_espirito_santo,testemunho:records.testemunho,sexo:records.sexo||'',contato_responsavel:records.contato_responsavel||'',estado_civil:records.estado_civil||'nao_informado',data_casamento:records.data_casamento,inicio_cpo:extra.inicio_cpo,inicio_colaborador:extra.inicio_colaborador,inicio_obra:extra.inicio_obra,inicio_coordenacao_fju:extra.inicio_coordenacao_fju,observacoes:extra.observacoes};
 for(const [key,value] of Object.entries(values)){
  const field=form.querySelector('[name="'+key+'"]');
  if(field&&!editedDuringLoad.has(key))field.value=value??'';
 }
 {const pastor=String(records?.patente||'').trim().toLowerCase()==='pastor';const addr=form.elements.endereco?.closest('label');if(addr)addr.hidden=pastor;}
 const spiritField=form.querySelector('[name="batizado_espirito_santo"]');
 if(spiritField&&!editedDuringLoad.has('batizado_espirito_santo')){spiritField.checked=records.batizado_espirito_santo===true;const w=form.querySelector('[data-spirit-date]');if(w)w.hidden=!spiritField.checked;}
 const altarField=form.querySelector('[name="deseja_obra_altar"]');
 if(altarField&&!editedDuringLoad.has('deseja_obra_altar'))altarField.checked=records.deseja_obra_altar===true;
 const normalizeSavedList=value=>{
  if(Array.isArray(value))return value.map(item=>String(item).trim()).filter(Boolean);
  if(typeof value!=='string'||!value.trim())return [];
  try{const parsed=JSON.parse(value);if(Array.isArray(parsed))return parsed.map(item=>String(item).trim()).filter(Boolean);}catch(_){}
  return value.split(',').map(item=>item.trim().replace(/^["']|["']$/g,'')).filter(Boolean);
 };
 const selectedProjects=new Set(normalizeSavedList(records.projetos));
 if(!editedDuringLoad.has('projetos'))for(const check of form.querySelectorAll('input[name="projetos"]'))check.checked=selectedProjects.has(check.value);
 const selectedLanguages=new Set(normalizeSavedList(records.idiomas));
 if(!editedDuringLoad.has('idiomas'))for(const check of form.querySelectorAll('input[name="idiomas"]'))check.checked=selectedLanguages.has(check.value);
 const chosenLanguages=[...form.querySelectorAll('input[name="idiomas"]:checked')].map(x=>x.value);
 const languageSummary=form.querySelector('[data-language-summary]');
 if(languageSummary)languageSummary.textContent=chosenLanguages.length?chosenLanguages.join(', '):'Selecione os idiomas';
 if(marriageWrap)marriageWrap.hidden=form.elements.estado_civil.value!=='casado';
 root.hidden=false;
 unlockControls();
 byId('fju-youth-edit-status').textContent='Dados carregados. Confira sua ficha e faça as alterações necessárias.';
 }catch(hydrationError){
  if(request!==youthProfileLoadSequence)return;
  status.textContent='Os dados chegaram, mas houve falha ao preencher a ficha: '+(hydrationError?.message||'Erro inesperado')+'. Seus dados continuam protegidos.';
  root.hidden=false;
  return;
 }
}

// As outras páginas levam ao login pelo endereço /#my-page: abre a My Page ao chegar por ele.
function openAccountFromHash(){if(location.hash==='#my-page'&&!dialog.open)void openAccount();}
window.addEventListener('hashchange',openAccountFromHash);
dialog.addEventListener('close',()=>{if(location.hash==='#my-page')history.replaceState(history.state,'',location.pathname+location.search);});
openAccountFromHash();
