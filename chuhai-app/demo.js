(()=>{
const real=window.fetch.bind(window), msg='在线演示版为只读:示例数据,不能保存、生成或运行';
const reply=(body,status)=>Promise.resolve(new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}}));
window.fetch=(input,init={})=>{
  const u=new URL(typeof input==='string'?input:input.url,location.href);
  if(!u.pathname.startsWith('/api/'))return real(input,init);
  if((init.method||'GET')==='GET'&&u.pathname in window.DEMO_DATA)return reply(window.DEMO_DATA[u.pathname],200);
  return reply({error:msg},403);
};
addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href*="/api/"]');if(a){e.preventDefault();alert(msg)}},true);
})();
