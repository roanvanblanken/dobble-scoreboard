export function watchChanges(base,token,onChange){
  const controller=new AbortController();
  let version='';
  (async()=>{
    while(!controller.signal.aborted){
      if(document.hidden){await new Promise(resolve=>{
        const done=()=>{document.removeEventListener('visibilitychange',done);controller.signal.removeEventListener('abort',done);resolve()};
        document.addEventListener('visibilitychange',done,{once:true});controller.signal.addEventListener('abort',done,{once:true});
      });continue}
      try{
        const response=await fetch(base+'/teacher/changes?version='+encodeURIComponent(version),{
          headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',cache:'no-store',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])
        });
        if(response.status===401)break;
        if(!response.ok)throw Error();
        const next=await response.json();
        if(next.version!==version){version=next.version;await onChange()}
      }catch{if(!controller.signal.aborted)await new Promise(resolve=>setTimeout(resolve,3000))}
    }
  })();
  return ()=>controller.abort();
}
