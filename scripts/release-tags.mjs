import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export function releaseTags({tag,prerelease,repository,version}){
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))throw Error('Ungültiger Repositoryname.');
  if(!/^v\d+\.\d+\.\d+(?:-beta\.\d+)?$/.test(tag)||tag!=='v'+version)throw Error('Release-Tag muss v + package.json-Version entsprechen.');
  const beta=tag.includes('-beta.');if(beta!==prerelease)throw Error('Beta-Tags müssen als Vorabversion veröffentlicht werden; stabile Tags dürfen keine Vorabversion sein.');
  const image='ghcr.io/'+repository.toLowerCase();return [image+':'+version,image+':'+(beta?'beta':'stable')];
}
export function betaTags({repository,version}){if(!version.includes('-beta.'))throw Error('Push-Veröffentlichung erlaubt nur Beta-Versionen.');return releaseTags({tag:'v'+version,prerelease:true,repository,version});}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const version=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url))).version;
  console.log((process.env.PUBLISH_BETA==='true'?betaTags({repository:process.env.REPOSITORY||'',version}):releaseTags({tag:process.env.RELEASE_TAG||'',prerelease:process.env.PRERELEASE==='true',repository:process.env.REPOSITORY||'',version})).join('\n'));
}
