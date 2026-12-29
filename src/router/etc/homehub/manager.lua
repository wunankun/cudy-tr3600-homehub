local j=require'luci.jsonc'
local dir='/etc/homehub/'
local tmp='/var/run/homehub/'
local core='/etc/homeproxy/'
local function read(f) local h=io.open(f);if not h then return '' end; local r=h:read('*a');h:close();return r end
local function read_bin(f) local h=io.open(f,'rb');if not h then return '' end; local r=h:read('*a');h:close();return r end
local function write(f,s)
 local u=(read('/proc/sys/kernel/random/uuid') or ''):gsub('[^%w]','')
 local t=f..'.tmp.'..(u~='' and u:sub(1,12) or (tostring(os.time())..(tostring({}):match('0x%x+') or 'x')))
 local h=assert(io.open(t,'w'));assert(h:write(s));assert(h:close());assert(os.rename(t,f))
end
local function q(s) return "'"..tostring(s):gsub("'","'\\''").."'" end
local function run(c) local h=assert(io.popen('exec 8>&- 9>&-; exec 2>/dev/null; '..c));local s=h:read('*a');h:close();return (s:gsub('%s+$','')) end
local function ok(c) return os.execute('exec 8>&- 9>&-; exec >/dev/null 2>&1; '..c)==0 end
local function later(c) ok('(sleep 1; '..c..') </dev/null 8>&- 9>&- >/dev/null 2>&1 & true') end
local function b64encode(s)
 local chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
 local out={}
 for i=1,#s,3 do
  local a=s:byte(i) or 0
  local b=s:byte(i+1)
  local c=s:byte(i+2)
  local n=a*65536+(b or 0)*256+(c or 0)
  out[#out+1]=chars:sub(math.floor(n/262144)%64+1,math.floor(n/262144)%64+1)
   ..chars:sub(math.floor(n/4096)%64+1,math.floor(n/4096)%64+1)
   ..(b and chars:sub(math.floor(n/64)%64+1,math.floor(n/64)%64+1) or '=')
   ..(c and chars:sub(n%64+1,n%64+1) or '=')
 end
 return table.concat(out)
end
local function parse(s) local a,b=pcall(j.parse,s);if a and type(b)=='table' then return b end;return {} end
local function schedule_parts(raw)
 if type(raw)~='string' then return nil end
 local s=raw:gsub('^%s+',''):gsub('%s+$','')
 if s=='' or s=='off' then return nil end
 local days,time={},nil
 local legacy=s:match('^(%d%d:%d%d)$')
 local weekly, t=s:match('^([0-6,]+)%s+(%d%d:%d%d)$')
 local seen={}
 if legacy then
  time=legacy
  for i=0,6 do days[#days+1]=i end
 elseif weekly then
  time=t
  for part in weekly:gmatch('[^,]+') do
   local n=tonumber(part)
   if not n or n<0 or n>6 or seen[n] then return nil end
   seen[n]=true;days[#days+1]=n
  end
 elseif s:sub(1,1)=='{' then
  local o=parse(s)
  time=type(o.time)=='string' and o.time:gsub('^%s+',''):gsub('%s+$','') or ''
  if type(o.days)=='table' then
   for _,v in ipairs(o.days) do
    local n=tonumber(v)
    if not n or n<0 or n>6 or n~=math.floor(n) or seen[n] then return nil end
    seen[n]=true;days[#days+1]=n
   end
  end
 end
 if not time or not time:match('^%d%d:%d%d$') or #days==0 then return nil end
 if tonumber(time:sub(1,2))>23 or tonumber(time:sub(4,5))>59 then return nil end
 table.sort(days)
 return days,time
end
local function schedule_string(raw)
 local days,time=schedule_parts(raw)
 if not days then return 'off' end
 return table.concat(days,',')..' '..time
end
local function base_config()
 local raw=read(dir..'base.json')
 if raw~='' then return parse(raw) end
 return parse(read(dir..'base.default.json'))
end
local function api(path,method,data)
 local c='curl -fsS --max-time 2 --unix-socket /var/run/homehub/api.sock '..q('http://localhost'..path)
 if method then c=c..' -X '..method end
 if data then c=c..' -H "Content-Type: application/json" -d '..q(j.stringify(data)) end
 if method then return ok(c) end
 return parse(run(c))
end
local function num(f) return tonumber(read(f)) or 0 end
local function err(s) return {error=s} end
local function iface(s) return parse(run('ifstatus '..s)) end
local function valid(s,n) return type(s)=='string' and #s>0 and #s<=n and not s:find('%c') end
local prefs=parse(read(dir..'prefs'))
local saved=parse(read(dir..'profiles'))
local function trim(s) return (tostring(s or ''):gsub('^%s+',''):gsub('%s+$','')) end
local STATIC_NODE='US-Static-ISP'
local STATIC_GROUP='StaticISP'
local STATIC_RELAY='StaticRelay'
local STATIC_LABEL='专属固定出口'
local function static_cfg()
 local c=parse(read(dir..'static-node.json'))
 if type(c)~='table' or not valid(c.server,253) or not valid(c.username,255) or not valid(c.password,255) then return nil end
 local port=tonumber(c.port)
 if not port or port<1 or port>65535 then return nil end
 local out={server=c.server,port=port,username=c.username,password=c.password}
 local label=trim(c.label)
 if label~='' and #label<=64 and not label:find('%c') then out.label=label end
 local relay=trim(c.relay)
 if relay~='' and #relay<=64 and not relay:find('%c') then out.relay=relay end
 return out
end
local function static_proxy()
 local c=static_cfg()
 if not c then return nil end
 return {name=STATIC_NODE,type='socks5',server=c.server,port=tonumber(c.port),username=c.username,password=c.password,udp=false,['ip-version']='ipv4',['dialer-proxy']=STATIC_RELAY}
end
local function ipv4_number(s)
 local a,b,c,d=tostring(s or ''):match('^(%d+)%.(%d+)%.(%d+)%.(%d+)$')
 if not a then return nil end
 local p={tonumber(a),tonumber(b),tonumber(c),tonumber(d)}
 for _,v in ipairs(p) do if v>255 then return nil end end
 return ((p[1]*256+p[2])*256+p[3])*256+p[4]
end
local function ipv4_from_number(n)
 n=math.floor(n)
 return tostring(math.floor(n/16777216)%256)..'.'..tostring(math.floor(n/65536)%256)..'.'..tostring(math.floor(n/256)%256)..'.'..tostring(n%256)
end
local events_file=dir..'events.log'
local snapshot_dir=dir..'snapshots'
local guard_path=dir..'guard'
local notify_file=dir..'notify.json'
local notify_state_file=dir..'notify-state.json'
local heal_file=dir..'heal-state.json'
local traffic_file=tmp..'proxy-traffic.json'
local snapshot_files={
 'etc/config/network','etc/config/wireless','etc/config/firewall','etc/config/dhcp',
 'etc/homehub/prefs','etc/homehub/profiles','etc/homehub/active','etc/homehub/reboot-time',
 'etc/homehub/base.json','etc/homehub/static-node.json','etc/homehub/notify.json',
 'etc/homehub/last-good','etc/homehub/usb-priority',
 'etc/homehub/usb-disabled','etc/homehub/usb-share','etc/homehub/usb-write','etc/homehub/usb-backup-disabled',
 'etc/config/ksmbd','etc/homeproxy/config.yaml','etc/homeproxy/nodes.yaml','etc/crontabs/root'
}
local network_guard_files={
 'etc/config/network','etc/config/wireless','etc/config/firewall','etc/config/dhcp',
 'etc/homehub/profiles','etc/homehub/active','etc/homehub/usb-priority','etc/homehub/usb-disabled'
}
local event_levels={info=true,ok=true,warn=true,err=true}
local event_kinds={boot=true,relay=true,subscription=true,thermal=true,heal=true,guard=true,snapshot=true,notify=true,system=true,schedule=true}
local function safe_text(s,n)
 s=tostring(s or ''):gsub('[%c]+',' '):gsub('%s+',' ')
 s=s:gsub('^%s+',''):gsub('%s+$','')
 if n and #s>n then s=s:sub(1,n) end
 return s
end
local function new_token(n)
 local u=(read('/proc/sys/kernel/random/uuid') or ''):gsub('%s+',''):gsub('%-','')
 if #u>=12 then return u:sub(1,n or 16) end
 return string.format('%x%04x',os.time()%0xffffffff,math.random(0,65535)):sub(1,n or 16)
end
local function ensure_dir(p)
 return ok('mkdir -p '..q(p)..' && chmod 700 '..q(p))
end
local function write_private(f,s)
 local p=f..'.tmp'
 local h=io.open(p,'w')
 if not h then return false end
 local good=h:write(s)
 h:close()
 if not good then os.remove(p);return false end
 ok('chmod 600 '..q(p))
 if not os.rename(p,f) then os.remove(p);return false end
 ok('chmod 600 '..q(f))
 return true
end
local function remove_path(p)
 if not p or p=='' or p=='/' then return false end
 return ok('rm -rf '..q(p))
end
local function copy_path(src,dst)
 local parent=dst:match('^(.*)/[^/]+$')
 if parent and parent~='' and not ok('mkdir -p '..q(parent)) then return false end
 if not ok('cp -p '..q(src)..' '..q(dst)) then return false end
 return ok('test -e '..q(dst)) and ok('chmod 600 '..q(dst))
end
local function file_hash(path)
 local s=run('sha256sum '..q(path)..' 2>/dev/null')
 return s:match('^(%x+)') or ''
end
local function hash_files(files)
 local out={}
 for _,rel in ipairs(files) do
  local p='/'..rel
  out[rel]=ok('test -e '..q(p)) and file_hash(p) or '-'
 end
 return out
end
local function hashes_equal(a,b)
 if type(a)~='table' or type(b)~='table' then return false end
 for k,v in pairs(a) do if b[k]~=v then return false end end
 for k,v in pairs(b) do if a[k]~=v then return false end end
 return true
end
local function backup_manifest(root,files)
 if not ensure_dir(root) then return false end
 local present,absent={},{}
 for _,rel in ipairs(files) do
  local src='/'..rel
  if ok('test -e '..q(src)) then
   if not copy_path(src,root..'/'..rel) then return false end
   present[#present+1]=rel
  else
   absent[#absent+1]=rel
  end
 end
 ok('chmod -R go-rwx '..q(root))
 return true,{present=present,absent=absent}
end
local function restore_manifest(root,files,manifest)
 if type(manifest)~='table' then return false end
 local allowed={}
 for _,rel in ipairs(files) do allowed[rel]=true end
 for _,rel in ipairs(manifest.present or {}) do
  if allowed[rel] then
   if not ok('test -e '..q(root..'/'..rel)) or not copy_path(root..'/'..rel,'/'..rel) then return false end
  end
 end
 for _,rel in ipairs(manifest.absent or {}) do
  if allowed[rel] then os.remove('/'..rel) end
 end
 return true
end
local function log_event(level,kind,message)
 level=event_levels[level] and level or 'info'
 kind=event_kinds[kind] and kind or 'system'
 local text=safe_text(message,240)
 if text=='' then return end
 local line=j.stringify({time=os.time(),level=level,kind=kind,message=text})
 ok("(umask 077; printf '%s\\n' "..q(line)..' >> '..q(events_file)..') && chmod 600 '..q(events_file))
end
local function duration_text(seconds)
 seconds=math.max(0,math.floor(tonumber(seconds) or 0))
 if seconds<60 then return tostring(math.max(1,seconds))..' 秒' end
 local mins=math.max(1,math.floor(seconds/60+0.5))
 if mins>=120 then
  local hours=math.floor(mins/60)
  local rest=mins%60
  return tostring(hours)..' 小时'..(rest>0 and (' '..rest..' 分钟') or '')
 end
 return tostring(mins)..' 分钟'
end
local function read_events(limit)
 local all={}
 for line in read(events_file):gmatch('[^\n]+') do
  local o=parse(line)
  if type(o)=='table' and type(o.time)=='number' then
   all[#all+1]={
    time=o.time,
    level=event_levels[o.level] and o.level or 'info',
    kind=event_kinds[o.kind] and o.kind or 'system',
    message=safe_text(o.message,240)
   }
  end
 end
 local out={}
 local maxCases=math.max(1,#all-(limit or 20)+1)
 for i=#all,maxCases,-1 do out[#out+1]=all[i] end
 return out
end
local function trim_events()
 local lines={}
 for line in read(events_file):gmatch('[^\n]+') do lines[#lines+1]=line end
 if #lines<=120 then return end
 local kept={}
 for i=#lines-99,#lines do kept[#kept+1]=lines[i] end
 write_private(events_file,table.concat(kept,'\n')..'\n')
end
local function read_crontab_lines()
 local lines={}
 for line in read('/etc/crontabs/root'):gmatch('[^\n]+') do lines[#lines+1]=line end
 return lines
end
local function write_crontab(lines)
 local content=table.concat(lines,'\n')
 if content~='' then content=content..'\n' end
 if not write_private('/etc/crontabs/root',content) then return false end
 return true
end
local function ensure_maintenance_cron()
 local lines=read_crontab_lines()
 local found=false
 for _,line in ipairs(lines) do
  if not line:match('^%s*#') and line:match('/etc/homehub/maintenance') and line:match('# homehub%-maintenance%s*$') then found=true end
 end
 if found then return false end
 table.insert(lines,1,'* * * * * /etc/homehub/maintenance # homehub-maintenance')
 if not write_crontab(lines) then return nil,'写入后台维护计划失败' end
 return true
end
local function snapshot_meta(id)
 if type(id)~='string' or #id>48 or not id:match('^[%w_%-]+$') then return nil end
 local m=parse(read(snapshot_dir..'/'..id..'/meta.json'))
 if type(m)~='table' or m.id~=id or type(m.time)~='number' or type(m.manifest)~='table' or
  type(m.manifest.present)~='table' or type(m.manifest.absent)~='table' then return nil end
 return m
end
local function snapshot_items()
 local items={}
 for id in run('ls -1 '..q(snapshot_dir)..' 2>/dev/null'):gmatch('[^\n]+') do
  local m=snapshot_meta(id)
  if m then
   items[#items+1]={id=m.id,time=m.time,kind=safe_text(m.kind,24),summary=safe_text(m.summary,80)}
  end
 end
 table.sort(items,function(a,b)return a.time>b.time end)
 return items
end
local function prune_snapshots(keep_id)
 local items=snapshot_items()
 local keep={}
 if type(keep_id)=='string' then keep[keep_id]=true end
 local slots=6-(keep_id and 1 or 0)
 for _,it in ipairs(items) do
  if slots<=0 then break end
  if not keep[it.id] then keep[it.id]=true;slots=slots-1 end
 end
 for _,it in ipairs(items) do
  if not keep[it.id] then remove_path(snapshot_dir..'/'..it.id) end
 end
end
local function snapshot_create(kind,summary,keep_id)
 if not ensure_dir(snapshot_dir) then return nil,'无法创建快照目录' end
 local id=os.date('%Y%m%d-%H%M%S')..'-'..new_token(6)
 local root=snapshot_dir..'/'..id
 if ok('test -e '..q(root)) then id=os.date('%Y%m%d-%H%M%S')..'-'..new_token(8);root=snapshot_dir..'/'..id end
 local copied,manifest=backup_manifest(root..'/files',snapshot_files)
 if not copied then remove_path(root);return nil,'创建配置快照失败' end
 local meta={id=id,time=os.time(),kind=safe_text(kind or 'manual',24),summary=safe_text(summary or '手动创建',80),manifest=manifest}
 if not write_private(root..'/meta.json',j.stringify(meta)) then remove_path(root);return nil,'写入快照信息失败' end
 ok('chmod -R go-rwx '..q(root)..' && chmod 700 '..q(root)..' '..q(root..'/files'))
 prune_snapshots(keep_id)
 return id
end
local function snapshot_delete(id)
 if not snapshot_meta(id) then return nil,'快照不存在' end
 if not remove_path(snapshot_dir..'/'..id) then return nil,'删除快照失败' end
 return true
end
local function reload_config_state()
 prefs=parse(read(dir..'prefs'))
 saved=parse(read(dir..'profiles'))
end
local function pending_url()
 local raw=read(tmp..'pending')
 if raw=='' then return '' end
 local o=parse(raw)
 local url=type(o)=='table' and type(o.url)=='string' and o.url or raw
 local at=type(o)=='table' and tonumber(o.at) or 0
 if at<=0 or os.time()-at>300 then
  os.remove(tmp..'pending')
  return ''
 end
 return url
end
local function link_pending()
 local raw=read(tmp..'link.json')
 if raw=='' then return false end
 local o=parse(raw)
 local at=type(o)=='table' and tonumber(o._at) or 0
 if at<=0 or os.time()-at>180 then
  os.remove(tmp..'link.json')
  return false
 end
 return true
end
local function clear_boot_retry()
 os.remove(tmp..'boot-retry')
 os.remove(tmp..'boot-retry-at')
end
local function mark_boot_retry(v)
 write(tmp..'boot-retry',tostring(v or 0))
 write(tmp..'boot-retry-at',tostring(os.time()))
end
local function boot_retry_pending()
 if read(tmp..'boot-retry')=='' then return false end
 local at=tonumber(read(tmp..'boot-retry-at')) or 0
 if at<=0 or os.time()-at>600 then
  clear_boot_retry()
  return false
 end
 return true
end
local function has_rel(files,rel)
 for _,v in ipairs(files or {}) do if v==rel then return true end end
 return false
end
local function current_wifi_ssids()
 return {mode='wifi',n0=run('uci -q get wireless.default_radio0.ssid'),n1=run('uci -q get wireless.default_radio1.ssid')}
end
local function wifi_runtime_matches(expected)
 if type(expected)~='table' then return true end
 for i=0,1 do
  local want=expected['n'..i]
  if type(want)=='string' and want~='' then
   if run('uci -q get wireless.default_radio'..i..'.ssid')~=want then return false end
   local info=parse(run('ubus -t 2 call iwinfo info '..q(j.stringify({device='phy0.'..i..'-ap0'}))))
   if type(info.ssid)~='string' or info.ssid~=want then return false end
  end
 end
 return true
end
local function wifi_clients_present()
 for i=0,1 do
  local o=parse(run('ubus -t 2 call iwinfo assoclist '..q(j.stringify({device='phy0.'..i..'-ap0'}))))
  if type(o.results)=='table' and #o.results>0 then return true end
 end
 return false
end
local function uplink_health()
 local route=run('ip -4 route show default')
 if route=='' then return false,'no-route' end
 local direct=ok('ping -c 1 -W 1 223.5.5.5') or ok('ping -c 1 -W 1 119.29.29.29') or
  ok('curl -4 -fsS --connect-timeout 2 --max-time 4 --noproxy "*" -o /dev/null http://connect.rom.miui.com/generate_204')
 if not direct then return false,'upstream' end
 return true,'ok'
end
local function url_encode(s)
 return (tostring(s):gsub('([^%w%-_%.~])',function(c) return string.format('%%%02X',string.byte(c)) end))
end
local function proxy_target_ok(port,url)
 return ok('curl -4 -fsS --connect-timeout 2 --max-time 4 --proxy http://127.0.0.1:'..tonumber(port)..' -o /dev/null '..q(url))
end
local function proxy_dns_health()
 local function answered(d)
  return tonumber(d.Status)==0 and type(d.Answer)=='table' and #d.Answer>0
 end
 local cn=answered(api('/dns/query?name=www.baidu.com&type=A'))
 local global=answered(api('/dns/query?name=www.google.com&type=A'))
 return cn and global,cn,global
end
local function proxy_health()
 local p=parse(read(dir..'prefs'))
 if (p.mode or 'rule')=='direct' then return true,'ok' end
 if not ok('pidof mihomo >/dev/null 2>&1') then return false,'core' end
 if not ok("ip route show table 10990 | grep -q '^default'") or not ok("ip rule show | grep -q '^10990:'") then
  return false,'route'
 end
 local version=api('/version')
 if type(version.version)~='string' or version.version=='' then return false,'core' end
 local b=base_config()
 local port=tonumber(b['mixed-port']) or 7890
 if proxy_target_ok(port,'http://www.gstatic.com/generate_204') or
    proxy_target_ok(port,'http://cp.cloudflare.com/generate_204') then return true,'ok' end
 local dnsOk,cn,global=proxy_dns_health()
 if not dnsOk then return false,'dns',cn and '国内 DNS 正常，国外 DNS 异常' or 'DNS 解析异常' end
 return false,'node','代理核心与 DNS 正常，但线路探测失败'
end
local function network_health()
 local healthy,reason=uplink_health()
 if not healthy then return false,reason end
 return proxy_health()
end
local function internet_health()
 local healthy,reason=network_health()
 if not healthy and reason~='no-route' and reason~='upstream' then return false,'proxy' end
 return healthy,reason
end
local function refresh_proxy_line(port)
 local pick=api('/proxies/Pick')
 local group=type(pick.now)=='string' and pick.now or ''
 if group~='Auto' and group~='CountryAuto' then return false,'manual' end
 local probe=url_encode('http://cp.cloudflare.com/generate_204')
 ok('curl -fsS --max-time 9 --unix-socket /var/run/homehub/api.sock '..
  q('http://localhost/group/'..group..'/delay?timeout=6000&url='..probe))
 if proxy_target_ok(port,'http://www.gstatic.com/generate_204') or
    proxy_target_ok(port,'http://cp.cloudflare.com/generate_204') then return true,group end
 return false,group
end
local function guard_meta()
 local m=parse(read(guard_path..'/meta.json'))
 if type(m)~='table' or type(m.id)~='string' or m.id:match('[^%w_%-]') or type(m.deadline)~='number' or type(m.files)~='table' or
  type(m.manifest)~='table' or type(m.manifest.present)~='table' or type(m.manifest.absent)~='table' then return nil end
 local allowed={}
 for _,rel in ipairs(snapshot_files) do allowed[rel]=true end
 for _,rel in ipairs(network_guard_files) do allowed[rel]=true end
 for _,rel in ipairs(m.files) do if not allowed[rel] then return nil end end
 return m
end
local function guard_remove()
 remove_path(guard_path)
 os.remove(tmp..'guard-seen')
end
local function guard_public()
 local m=guard_meta()
 if not m then return {pending=false} end
 local now=os.time()
 local changing=read(tmp..'changing')
 local change_busy=changing~='' and (tonumber(changing) or 0)>now
 local ready=m.applied~=nil and now>=(tonumber(m.ready_at) or 0) and not change_busy
 return {
  pending=true,id=m.id,kind=m.kind or 'network',scope=m.scope or 'network',label=safe_text(m.label,80),
  summary=safe_text(m.label,80),
  deadline=m.deadline,remaining=math.max(0,m.deadline-now),ready=ready,rollingBack=m.rolling_back==true
 }
end
local function guard_healthy(m)
 local oknet,reason=uplink_health()
 if not oknet then return false,reason end
 if m.proxy_guard then
  local okall,why=internet_health()
  if not okall then return false,why end
 end
 local expected=type(m.expected)=='table' and m.expected or {}
 if m.kind=='wifi' or expected.mode=='wifi' then
  if not wifi_runtime_matches(m.expected) then return false,'wifi' end
  local seen=tonumber(read(tmp..'guard-seen')) or 0
  local readyAt=tonumber(m.applied_at) or tonumber(m.ready_at) or m.created or 0
  local alive=seen>=readyAt and (os.time()-seen<=25)
  local tailOnline=false
  if ok('command -v tailscale') then
   local ts=parse(run('tailscale status --json'))
   tailOnline=ts.BackendState=='Running' and type(ts.Self)=='table' and ts.Self.Online~=false
  end
  if not alive and not wifi_clients_present() and not tailOnline then return false,'offline-client' end
 end
 return true,'ok'
end
local function guard_rollback(reason,manual,sync,no_relay)
 local m=guard_meta()
 if not m then return nil,'当前没有待处理的保护快照' end
 if not m.rolling_back then
  if m.applied then
   local cur=hash_files(m.files)
   if not hashes_equal(cur,m.applied) then
    guard_remove()
    log_event('warn','guard','检测到配置在保护期内被再次修改，已取消自动回滚')
    write(tmp..'job','检测到后续配置修改，已取消自动回滚')
    return nil,'检测到后续配置修改，已取消自动回滚'
   end
  end
  m.rolling_back=true
  if not write_private(guard_path..'/meta.json',j.stringify(m)) then return nil,'无法更新保护记录，已取消回滚' end
 end
 if not restore_manifest(guard_path..'/files',m.files,m.manifest) then
  os.remove(tmp..'link.json')
  clear_boot_retry()
  os.remove(tmp..'changing')
  log_event('err','guard','恢复保护快照失败，已保留保护数据')
  write(tmp..'job','恢复保护快照失败，已保留保护数据')
  return nil,'恢复保护快照失败'
 end
 os.remove(tmp..'temp.json')
 os.remove(tmp..'link.json')
 clear_boot_retry()
 os.remove(tmp..'changing')
 reload_config_state()
 local prof=saved[read(dir..'active')]
 local resume=type(prof)=='table' and not no_relay
 local proxyChanged=has_rel(m.files,'etc/homeproxy/config.yaml') or has_rel(m.files,'etc/homeproxy/nodes.yaml') or has_rel(m.files,'etc/homehub/base.json') or has_rel(m.files,'etc/homehub/static-node.json') or has_rel(m.files,'etc/homehub/prefs')
 local cmd='ubus call network reload; /etc/init.d/firewall reload; /etc/init.d/dnsmasq reload; wifi reload'
 if proxyChanged then cmd=cmd..'; /etc/init.d/homeproxy restart' end
 if has_rel(m.files,'etc/crontabs/root') then cmd=cmd..'; /etc/init.d/cron restart' end
 if has_rel(m.files,'etc/homehub/usb-disabled') or has_rel(m.files,'etc/homehub/usb-priority') then cmd=cmd..'; /etc/homehub/usb-net' end
 if has_rel(m.files,'etc/config/ksmbd') or has_rel(m.files,'etc/homehub/usb-share') or has_rel(m.files,'etc/homehub/usb-write') then
  cmd=cmd..'; (pidof ksmbd.mountd >/dev/null 2>&1 && /etc/init.d/ksmbd restart) || true'
 end
 guard_remove()
 if sync then
  ok(cmd)
  if resume then later('/usr/libexec/rpcd/cudyhub relayresume') end
 elseif resume then
  later(cmd..'; /usr/libexec/rpcd/cudyhub relayresume')
 else
  later(cmd)
 end
 log_event('warn','guard',manual and '已手动回滚到保护前配置' or ('自动回滚：'..safe_text(reason or '配置未确认',120)))
 if not no_relay then
  if resume then
   write(tmp..'job',manual and '已恢复保护前配置，正在重新连接保存的中继' or '新配置无法正常联网，已恢复原配置并正在重连中继')
  else
   write(tmp..'job',manual and '已恢复到保护前配置' or '新配置无法正常联网，已自动恢复保护前配置')
  end
 end
 return true
end
local function guard_heartbeat(token)
 local m=guard_meta()
 if not m or token~=m.id then return err('保护已结束') end
 write(tmp..'guard-seen',tostring(os.time()))
 return {ok=true}
end
local function guard_cancel(reason)
 if guard_meta() then
  guard_remove()
  log_event('info','guard',safe_text(reason or '已取消本次配置保护',120))
 end
end
local function guard_begin(kind,scope,label,files,expected)
 if guard_meta() then return nil,'当前网络配置仍在保护确认期，请先确认或回滚' end
 if link_pending() or num(tmp..'changing')>os.time() then return nil,'当前网络正在切换，请稍后再试' end
 guard_remove()
 if not ensure_dir(guard_path) then return nil,'无法创建保护目录' end
 local copied,manifest=backup_manifest(guard_path..'/files',files)
 if not copied then guard_remove();return nil,'无法创建保护快照，已取消修改' end
 local now=os.time()
 local token=new_token(16)
 local proxyGuard=(prefs.mode or 'rule')~='direct' and ok('pidof mihomo >/dev/null 2>&1') and ok("ip route show table 10990 | grep -q '^default'")
 local meta={
  version=1,id=token,kind=kind or 'network',scope=scope or 'network',
  label=safe_text(label,80),created=now,deadline=now+90,ready_at=now+9999,
  files=files,manifest=manifest,expected=expected or {},
  proxy_guard=proxyGuard==true
 }
 if not write_private(guard_path..'/meta.json',j.stringify(meta)) then guard_remove();return nil,'无法写入保护记录' end
 ok('chmod -R go-rwx '..q(guard_path)..' && chmod 700 '..q(guard_path)..' '..q(guard_path..'/files'))
 later('sleep 90; /usr/libexec/rpcd/cudyhub guardcheck '..token)
 log_event('info','guard','已启用 90 秒配置保护：'..safe_text(label,80))
 return token
end
local function guard_note_applied(token,delay,expected,proxyGuard)
 local m=guard_meta()
 if not m or (token and token~=m.id) then return end
 if type(expected)=='table' then m.expected=expected end
 if proxyGuard~=nil then m.proxy_guard=proxyGuard==true end
 local now=os.time()
 m.applied_at=now
 m.applied=hash_files(m.files)
 m.ready_at=now+(tonumber(delay) or 2)
 m.deadline=now+90
 if not write_private(guard_path..'/meta.json',j.stringify(m)) then return end
 later('sleep 90; /usr/libexec/rpcd/cudyhub guardcheck '..m.id)
end
local function guard_confirm(token)
 local m=guard_meta()
 if not m or token~=m.id then return err('保护已结束或已失效，请刷新状态') end
 if m.rolling_back then return err('保护配置正在回滚，请稍候重试') end
 local now=os.time()
 if m.applied==nil or now<(tonumber(m.ready_at) or 0) or (read(tmp..'changing')~='' and (tonumber(read(tmp..'changing')) or 0)>now) then
  return err('新配置尚未应用完成，请稍候再确认')
 end
 if not hashes_equal(hash_files(m.files),m.applied) then
  guard_remove()
  log_event('warn','guard','检测到后续配置修改，已结束本次保护')
  return err('配置已被其他操作修改，本次保护已结束')
 end
 guard_remove()
 log_event('ok','guard','已确认并保留新的网络配置')
 write(tmp..'job','已确认新配置')
 return {ok=true}
end
local function guard_check(token,sync)
 local m=guard_meta()
 if not m then return nil end
 if token and token~='' and token~=m.id then return nil end
 local now=os.time()
 if now<m.deadline then return nil end
 local changing=read(tmp..'changing')
 if link_pending() or (changing~='' and (tonumber(changing) or 0)>now) then return 'deferred' end
 if m.rolling_back then
  local done=guard_rollback('重试恢复保护配置',false,sync==true)
  return done and 'rolled_back' or 'failed'
 end
 if m.applied==nil then
  local done=guard_rollback('配置应用未完成',false,sync==true)
  return done and 'rolled_back' or 'failed'
 end
 local healthy=guard_healthy(m)
 if healthy then
  guard_remove()
  log_event('ok','guard','新网络配置在保护期内保持联网，已自动保留')
  write(tmp..'job','新配置已通过联网保护检查')
  return 'retained'
 end
 local done=guard_rollback('新配置无法正常联网',false,sync==true)
 return done and 'rolled_back' or 'failed'
end
local function thermal_validate(raw)
 if type(raw)~='table' or type(raw.thresholds)~='table' or #raw.thresholds~=4 then
  return nil,'请填写 4 个递增的温度阈值'
 end
 local t={}
 for i=1,4 do
  local n=tonumber(raw.thresholds[i])
  if not n or n~=math.floor(n) or n<20 or n>110 then return nil,'温度阈值必须是整数摄氏度' end
  t[i]=n
 end
 local h=tonumber(raw.hysteresis)
 if not h or h~=math.floor(h) or h<2 or h>8 then return nil,'回差需为 2 至 8°C 的整数' end
 if t[1]<40 or t[1]>75 or t[4]<70 or t[4]>90 then return nil,'安全范围为 40–90°C，最低档不高于 75°C' end
 for i=2,4 do if t[i]-t[i-1]<3 then return nil,'相邻档位至少相差 3°C' end end
 return {thresholds=t,hysteresis=h}
end
local function thermal_settings(p)
 local raw=type(p)=='table' and p.thermal or nil
 local valid=thermal_validate(raw)
 if valid then return valid end
 return {thresholds={55,65,72,80},hysteresis=3}
end
local function temp_value(raw)
 local n=tonumber(raw)
 if not n or n<5000 or n>150000 then return nil end
 return math.floor(n/100)/10
end
local function thermal_public(p,tempRaw,fan,boost)
 local c=thermal_settings(p)
 local temp=temp_value(tempRaw)
 return {thresholds=c.thresholds,hysteresis=c.hysteresis,temp=temp,tempValid=temp~=nil,sensorError=temp and '' or '温度传感器读数异常',fan=tonumber(fan) or 0,boost=boost==true}
end
local function thermal_apply()
 local raw=tonumber(read('/sys/class/thermal/thermal_zone0/temp'))
 if not raw or raw<5000 or raw>150000 then return end
 local temp=raw/1000
 local p=parse(read(dir..'prefs'))
 local c=thermal_settings(p)
 local cur=tonumber(read('/sys/class/thermal/cooling_device0/cur_state')) or 1
 cur=math.max(0,math.min(4,math.floor(cur)))
 local now=os.time()
 local boostUntil=tonumber(read(tmp..'boost-until')) or 0
 local target=cur
 if now<boostUntil then
  target=4
 elseif temp>=90 then
  target=4
 else
  local t=c.thresholds
  while target>0 and temp<t[target]-c.hysteresis do target=target-1 end
  while target<4 and temp>=t[target+1] do target=target+1 end
  if temp<t[1]-c.hysteresis then target=0 end
 end
 if target<0 then target=0 elseif target>4 then target=4 end
 if target~=cur then
  local h=io.open('/sys/class/thermal/cooling_device0/cur_state','w')
  if h then
   h:write(tostring(target))
   h:close()
  end
 end
 write(tmp..'fan-level',tostring(target))
 local hot=(temp>=c.thresholds[4] or temp>=90)
 local latched=read(tmp..'hot-alert')=='1'
 if hot and not latched then
  write(tmp..'hot-alert','1')
  log_event('warn','thermal',string.format('CPU 温度达到高温阈值（%.1f°C）',temp))
 elseif not hot and latched and temp<=c.thresholds[4]-c.hysteresis then
  os.remove(tmp..'hot-alert')
  log_event('info','thermal','CPU 温度已回落到安全范围')
 end
end
local function notify_defaults()
 return {enabled=false,provider='ntfy',url='',allow_private=false,expiryDays=7,trafficPercent=90,offlineMinutes=3}
end
local function notify_cfg()
 local d=notify_defaults()
 local r=parse(read(notify_file))
 local cfg=d
 cfg.enabled=r.enabled==true
 cfg.provider=(r.provider=='bark' or r.provider=='ntfy') and r.provider or 'ntfy'
 cfg.url=type(r.url)=='string' and r.url or ''
 cfg.allow_private=r.allow_private==true
 local ed=tonumber(r.expiryDays)
 cfg.expiryDays=(ed and ed==math.floor(ed) and ed>=1 and ed<=30) and ed or d.expiryDays
 local tp=tonumber(r.trafficPercent)
 cfg.trafficPercent=(tp and tp==math.floor(tp) and tp>=50 and tp<=99) and tp or d.trafficPercent
 local om=tonumber(r.offlineMinutes)
 cfg.offlineMinutes=(om and om==math.floor(om) and om>=1 and om<=30) and om or d.offlineMinutes
 return cfg
end
local function notify_target(url)
 local authority=url:match('^https://([^/]+)')
 if not authority or authority:find('@') then return nil end
 local host,port=authority:match('^([%w%.%-]+):(%d+)$')
 if host then
  port=tonumber(port)
  if not port or port<1 or port>65535 then return nil end
 else
  host=authority
  port=443
 end
 if not host or not host:match('^[%w%.%-]+$') or host:sub(1,1)=='.' or host:find('%.%.') or host:sub(-1)=='.' then return nil end
 return host:lower(),port
end
local function canonical_ipv4_number(host)
 local a,b,c,d=host:match('^(%d+)%.(%d+)%.(%d+)%.(%d+)$')
 if not a then return nil end
 local parts={a,b,c,d}
 for _,v in ipairs(parts) do
  if #v>1 and v:sub(1,1)=='0' then return nil end
  if #v>3 or tonumber(v)>255 then return nil end
 end
 return ((tonumber(a)*256+tonumber(b))*256+tonumber(c))*256+tonumber(d)
end
local function resolved_ipv4s(host,server)
 local out_file=tmp..'notify-dns-'..new_token(8)
 os.remove(out_file)
 local query='nslookup -type=A '..q(host)..(server and (' '..q(server)) or '')
 run('('..query..' >'..q(out_file)..' 2>/dev/null) & p=$!; i=0; while kill -0 $p 2>/dev/null && [ "$i" -lt 3 ]; do sleep 1; i=$((i+1)); done; kill $p 2>/dev/null || true; wait $p 2>/dev/null || true')
 local out=read(out_file)
 os.remove(out_file)
 local ips,seen,answer={},{},false
 for line in out:gmatch('[^\n]+') do
  if line:match('^Name:') or line:match('^Non%-authoritative') then answer=true end
  if answer then
   for ip in line:gmatch('(%d+%.%d+%.%d+%.%d+)') do
    if not seen[ip] then seen[ip]=true;ips[#ips+1]=ip end
   end
  end
 end
 return ips
end
local function private_ipv4(n)
 local a=math.floor(n/16777216)%256
 local b=math.floor(n/65536)%256
 local c=math.floor(n/256)%256
 if a==0 or a==127 or (a==169 and b==254) or a>=224 then return 'deny' end
 if a==10 or (a==172 and b>=16 and b<=31) or (a==192 and b==168) or (a==100 and b>=64 and b<=127) then return 'private' end
 if (a==192 and b==0 and (c==0 or c==2)) or (a==192 and b==31 and c==196) or (a==192 and b==52 and c==193) or
  (a==192 and b==88 and c==99) or (a==192 and b==175 and c==48) or
  (a==198 and (b==18 or b==19)) or (a==198 and b==51 and c==100) or (a==203 and b==0 and c==113) then return 'deny' end
 return 'public'
end
local function notify_validate_url(url,allowPrivate)
 url=trim(url)
 if not valid(url,512) or url:find('[%s"\\]') then return nil,'通知地址格式无效' end
 if not url:match('^https://') then return nil,'通知地址必须使用 HTTPS' end
 local host,port=notify_target(url)
 if not host then return nil,'通知地址格式无效' end
 if host=='localhost' or host:match('%.localhost$') then return nil,'不允许使用本机通知地址' end
 if host:match('^0[xX]%x+$') then return nil,'通知地址格式无效' end
 for label in host:gmatch('[^%.]+') do
  if #label>63 or not label:match('^[%w]([%w%-]*[%w])?$') then return nil,'通知地址格式无效' end
 end
 local literal=host:match('^[%d%.]+$') or host:match('^%d+$') or host:match('^0[xX]%x+$')
 if literal then
  local n=canonical_ipv4_number(host)
  if not n then return nil,'通知地址格式无效' end
  local kind=private_ipv4(n)
  if kind=='deny' then return nil,'不允许使用本机、保留或链路本地通知地址' end
  if kind=='private' and not allowPrivate then return nil,'局域网地址需要在设置中显式允许' end
  return url,host,port,''
 end
 if host:match('%.local$') and not allowPrivate then return nil,'局域网地址需要在设置中显式允许' end
 local ips=resolved_ipv4s(host)
 local function all_fake(list)
  if #list==0 then return false end
  for _,ip in ipairs(list) do
   local n=canonical_ipv4_number(ip)
   if not n then return false end
   local a=math.floor(n/16777216)%256
   local b=math.floor(n/65536)%256
   if not (a==198 and (b==18 or b==19)) then return false end
  end
  return true
 end
 if all_fake(ips) then
  for _,server in ipairs({'223.5.5.5','119.29.29.29'}) do
   local real=resolved_ipv4s(host,server)
   if #real>0 and not all_fake(real) then ips=real;break end
  end
 end
 if #ips==0 then
  if allowPrivate then return nil,'通知地址未能解析为 IPv4 地址' end
  return nil,'通知地址未能解析为公网 IPv4 地址'
 end
 for _,ip in ipairs(ips) do
   local n=canonical_ipv4_number(ip)
   local kind=n and private_ipv4(n) or 'deny'
   if kind=='deny' then return nil,'不允许使用本机、保留或链路本地通知地址' end
   if kind=='private' and not allowPrivate then return nil,'局域网地址需要在设置中显式允许' end
 end
 return url,host,port,ips[1]
end
local function notify_public()
 local c=notify_cfg()
 local s=parse(read(notify_state_file))
 return {
  enabled=c.enabled,configured=c.url~='',provider=c.provider,allowPrivate=c.allow_private,
  expiryDays=c.expiryDays,trafficPercent=c.trafficPercent,offlineMinutes=c.offlineMinutes,
  lastTest=tonumber(s.lastTest) or 0,lastError=safe_text(s.lastError or '',160)
 }
end
local function notify_state_write(s)
 return write_private(notify_state_file,j.stringify(s))
end
local function notify_send(title,body)
 local c=notify_cfg()
 local url,host,port,pinned=notify_validate_url(c.url,c.allow_private)
 if not url then return false,'尚未配置有效的通知地址' end
 local target,bodyText,extraHeader
 if c.provider=='bark' then
  local u=url:gsub('/+$','')
  local base,key=u:match('^(https://[^/]+)/([^/]+)$')
  if not base or not key or not key:match('^[%w_%-%.~]+$') then return false,'Bark 地址格式应为 https://api.day.app/设备Key' end
  target=base..'/push'
  bodyText=j.stringify({device_key=key,title=safe_text(title,80),body=safe_text(body,1000),group='homehub'})
  extraHeader='-H "Content-Type: application/json"'
 else
  target=url
  bodyText=safe_text(title,80)..'\n'..safe_text(body,1000)
  extraHeader='-H "Title: HomeHub" -H "Priority: default" -H "Tags: bell"'
 end
 local conf=tmp..'notify-curl.conf'
 local bodyFile=tmp..'notify-body'
 if not write_private(conf,'url = "'..target..'"\n') then return false,'无法准备通知请求' end
 if not write_private(bodyFile,bodyText) then os.remove(conf);return false,'无法准备通知内容' end
 local resolveArg=pinned~='' and (' --resolve '..q(host..':'..port..':'..pinned)) or ''
 local cmd='curl -4 -sS --proto =https --connect-timeout 3 --max-time 10'..resolveArg..' -o /dev/null -w "%{http_code}" -K '..q(conf)..' '..extraHeader..' --data-binary @'..q(bodyFile)
 local code=run(cmd)
 os.remove(conf)
 os.remove(bodyFile)
 if code:match('^2%d%d$') then return true,'' end
 if code:match('^%d%d%d$') then return false,'通知服务返回 HTTP '..code end
 return false,'通知发送失败，请检查地址或网络'
end
local function notify_alert(key,title,body,cooldown)
 local c=notify_cfg()
 if not c.enabled or c.url=='' then return false end
 local st=parse(read(notify_state_file))
 st.last=type(st.last)=='table' and st.last or {}
 st.fail=type(st.fail)=='table' and st.fail or {}
 local now=os.time()
 local last=tonumber(st.last[key]) or 0
 if cooldown and now-last<cooldown then return false end
 local lastFail=tonumber(st.fail[key]) or 0
 if lastFail>0 and now-lastFail<300 then return false end
 local sent,reason=notify_send(title,body)
 st.lastError=sent and '' or safe_text(reason or '通知发送失败',160)
 st.lastAttempt=now
 if sent then
  st.last[key]=now
  st.fail[key]=nil
  st.lastSent=now
 else
  st.fail[key]=now
  log_event('warn','notify','通知发送失败')
 end
 notify_state_write(st)
 return sent
end
local function notify_save(opt)
 local old=notify_cfg()
 if type(opt)~='table' then return err('通知设置无效') end
 local provider=opt.provider
 if provider~='bark' and provider~='ntfy' then return err('请选择 Bark 或 ntfy') end
 local allowPrivate=opt.allowPrivate==true
 local incoming=trim(type(opt.url)=='string' and opt.url or '')
 local url=incoming~='' and incoming or old.url
 if url~='' then
  if not (incoming=='' and url==old.url and allowPrivate==old.allow_private) then
   local validUrl,hostOrErr=notify_validate_url(url,allowPrivate)
   if not validUrl then return err(hostOrErr) end
   url=validUrl
  end
 end
 local expiry=tonumber(opt.expiryDays)
 local traffic=tonumber(opt.trafficPercent)
 local offline=tonumber(opt.offlineMinutes)
 if not expiry or expiry~=math.floor(expiry) or expiry<1 or expiry>30 then return err('到期提醒天数需为 1 至 30') end
 if not traffic or traffic~=math.floor(traffic) or traffic<50 or traffic>99 then return err('流量提醒阈值需为 50% 至 99%') end
 if not offline or offline~=math.floor(offline) or offline<1 or offline>30 then return err('断网提醒时长需为 1 至 30 分钟') end
 local enabled=opt.enabled==true
 if enabled and url=='' then return err('启用通知前请填写通知地址') end
 if enabled and provider=='bark' then
  local u=url:gsub('/+$','')
  local base,key=u:match('^(https://[^/]+)/([^/]+)$')
  if not base or not key or not key:match('^[%w_%-%.~]+$') then return err('Bark 地址格式应为 https://api.day.app/设备Key') end
 end
 local cfg={enabled=enabled,provider=provider,url=url,allow_private=allowPrivate,expiryDays=expiry,trafficPercent=traffic,offlineMinutes=offline}
 local targetChanged=url~=old.url or provider~=old.provider
 if not write_private(notify_file,j.stringify(cfg)) then return err('保存通知设置失败') end
 if targetChanged then os.remove(notify_state_file) end
 log_event('info','notify',enabled and '通知提醒已更新并启用' or '通知提醒设置已保存')
 return {ok=true}
end
local function notify_clear()
 local old=notify_cfg()
 old.url=''
 old.enabled=false
 if not write_private(notify_file,j.stringify(old)) then return err('清除通知地址失败') end
 os.remove(notify_state_file)
 log_event('info','notify','已清除通知地址')
 return {ok=true}
end
local function notify_test()
 local c=notify_cfg()
 if c.url=='' then return err('请先填写并保存通知地址') end
 local okSend,reason=notify_send('HomeHub 通知测试','这是一条来自 HomeHub 的测试通知。')
 local st=parse(read(notify_state_file))
 st.lastTest=os.time()
 st.lastError=okSend and '' or safe_text(reason or '通知发送失败',160)
 notify_state_write(st)
 if not okSend then
  log_event('warn','notify','测试通知发送失败')
  return err(reason or '通知发送失败')
 end
 log_event('ok','notify','测试通知已发送')
 return {ok=true}
end
local function notification_checks()
 local c=notify_cfg()
 if not c.enabled or c.url=='' then return end
 local provider=api('/providers/proxies/provider')
 local info=provider.subscriptionInfo or provider.subscriptioninfo or {}
 local now=os.time()
 local expire=tonumber(info.Expire or info.expire)
 if c.expiryDays>0 and expire and expire>0 then
  local remain=expire-now
  if remain<=c.expiryDays*86400 then
   local msg=remain<=0 and '订阅已到期，请及时续费或更新订阅。' or ('订阅将在 '..math.ceil(remain/86400)..' 天内到期，请及时续费。')
   notify_alert('expiry','HomeHub 订阅提醒',msg,86400)
  end
 end
 local total=tonumber(info.Total or info.total)
 if total and total>0 then
  local used=(tonumber(info.Upload or info.upload) or 0)+(tonumber(info.Download or info.download) or 0)
  local pct=used*100/total
  if pct>=c.trafficPercent then
   local remainGB=math.max(0,total-used)/1073741824
   notify_alert('traffic','HomeHub 流量提醒',string.format('订阅流量已使用 %.0f%%，剩余 %.2f GB。',pct,remainGB),43200)
  end
 end
end
local function heal_public()
 local st=parse(read(heal_file))
 local labels={['no-route']='无默认路由',upstream='外网不可达',proxy='代理链路异常',core='代理核心异常',route='代理策略路由异常',dns='DNS 解析异常',node='代理线路不可用',wifi='无线配置未生效',['offline-client']='管理连接未恢复',ok='正常'}
 local p=prefs
 local enabled=not (type(p.watchdog)=='table' and p.watchdog.enabled==false)
 return {
  enabled=enabled,
  offlineSince=tonumber(st.first_fail) or 0,
  lastReason=labels[st.last_reason] or '',
  stage=tonumber(st.stage) or 0,
  cycle=tonumber(st.cycle) or 0,
  cooldownUntil=tonumber(st.cooldown_until) or 0,
  lastAction=safe_text(st.last_action or '',80),
  lastActionAt=tonumber(st.last_action_at) or 0,
  lastCheck=tonumber(read(tmp..'maintenance-last')) or 0
 }
end
local function mask_prefix(s)
 s=trim(s)
 local p=tonumber(s)
 if p and p>=1 and p<=32 then return math.floor(p) end
 local n=ipv4_number(s)
 if not n or n==0 then return nil end
 local prefix=0
 for bit=31,0,-1 do
  if math.floor(n/2^bit)%2==1 then prefix=prefix+1 else break end
 end
 local covered=prefix>0 and (2^(32-prefix)) or 0
 if n~=(4294967296-covered) then return nil end
 return prefix
end
local function ipv4cidr(s)
 s=trim(s)
 if not s:find('/') then s=s..'/32' end
 local a,b,c,d,m=s:match('^(%d+)%.(%d+)%.(%d+)%.(%d+)/([%d%.]+)$')
 if not a then return nil end
 for _,v in ipairs({a,b,c,d}) do if tonumber(v)>255 then return nil end end
 local p=mask_prefix(m)
 if not p or p<1 or p>32 then return nil end
 return tostring(tonumber(a))..'.'..tostring(tonumber(b))..'.'..tostring(tonumber(c))..'.'..tostring(tonumber(d))..'/'..tostring(p)
end
local lan_cache=nil
local function lan_info()
 if lan_cache then return lan_cache end
 local gateway='192.168.88.1'
 local cidr=nil
 local st=parse(run('ubus call network.interface.lan status'))
 local addr=type(st['ipv4-address'])=='table' and st['ipv4-address'][1] or {}
 local candidate=trim(type(addr.address)=='string' and addr.address or '')
 if candidate~='' and not candidate:find('/') then
  local mask=trim(type(addr.mask)=='number' and tostring(addr.mask) or (type(addr.mask)=='string' and addr.mask or ''))
  if mask~='' then candidate=candidate..'/'..mask end
 end
 if candidate=='' then
  candidate=trim(run('uci -q get network.lan.ipaddr'))
  if candidate~='' and not candidate:find('/') then
   local mask=trim(run('uci -q get network.lan.netmask'))
   if mask~='' then candidate=candidate..'/'..mask end
  end
 end
 cidr=ipv4cidr(candidate)
 if cidr then gateway=cidr:match('^([^/]+)/') end
 local first,second,third=gateway:match('^(%d+)%.(%d+)%.(%d+)%.%d+$')
 if not first then
  first,second,third='192','168','88'
  gateway='192.168.88.1'
  cidr='192.168.88.1/24'
 end
 local prefixLen=tonumber(cidr:match('/(%d+)$')) or 24
 local size=2^(32-prefixLen)
 local network=math.floor((ipv4_number(gateway) or 0)/size)*size
 local networkIp=ipv4_from_number(network)
 local prefix=networkIp:match('^(%d+%.%d+%.%d+)%.') or (first..'.'..second..'.'..third)
 prefix=prefix..'.'
 local netLast=network%256
 local start=tonumber(run('uci -q get dhcp.lan.start')) or 100
 local limit=tonumber(run('uci -q get dhcp.lan.limit')) or 150
 if start<2 or start>254 then start=100 end
 if limit<1 or limit>253 then limit=150 end
 local maxOffset=math.min(size-2,254-netLast)
 if maxOffset<1 then maxOffset=1 end
 local offsetStart=math.min(start,maxOffset)
 local offsetEnd=math.min(offsetStart+limit-1,maxOffset)
 lan_cache={ip=gateway,prefix=prefix,subnet=networkIp..'/'..tostring(prefixLen),poolStart=netLast+offsetStart,poolEnd=netLast+offsetEnd,network=network,size=size,cidrPrefix=prefixLen}
 return lan_cache
end
local system_cache=nil
local function system_info()
 if system_cache then return system_cache end
 local board=parse(run('ubus call system board'))
 local rel=type(board.release)=='table' and board.release or {}
 local hostname=trim(run('cat /proc/sys/kernel/hostname'))
 if hostname=='' then hostname=trim(type(board.hostname)=='string' and board.hostname or '') end
 local model=trim(type(board.model)=='string' and board.model or '')
 local release=trim(type(rel.description)=='string' and rel.description or '')
 if release=='' then
  local dist=trim(type(rel.distribution)=='string' and rel.distribution or 'OpenWrt')
  local ver=trim(type(rel.version)=='string' and rel.version or '')
  release=trim(dist..' '..ver)
 end
 system_cache={hostname=hostname~='' and hostname or 'openwrt',model=model~='' and model or 'OpenWrt 路由器',release=release~='' and release or 'OpenWrt'}
 return system_cache
end
local function lan_ip(s)
 local c=ipv4cidr(s)
 if not c then return nil end
 local ip,p=c:match('^([^/]+)/(%d+)$')
 if p~='32' then return nil end
 local meta=lan_info()
 local n=ipv4_number(ip)
 if not n or not meta.network or not meta.size or math.floor(n/meta.size)~=math.floor(meta.network/meta.size) then return nil end
 local last=tonumber(ip:match('%.(%d+)$'))
 if not last or last<1 or last>254 then return nil end
 return ip
end
local function normalize_mac(s)
 s=trim(s):lower():gsub('-',':')
 local parts={}
 for p in s:gmatch('[^:]+') do
  if #p<1 or #p>2 or not p:match('^[0-9a-f]+$') then return nil end
  parts[#parts+1]=#p==1 and '0'..p or p
 end
 if #parts~=6 then return nil end
 return table.concat(parts,':')
end
local function dhcp_hosts()
 local list,byMac={},{}
 local u=require'uci'.cursor()
 u:foreach('dhcp','host',function(s)
  local section=s['.name']
  local ip=lan_ip(type(s.ip)=='string' and s.ip or '')
  local name=type(s.name)=='string' and trim(s.name) or ''
  local raw=type(s.mac)=='string' and s.mac or ''
  if ip then
   for token in raw:gmatch('[^,%s]+') do
    local m=normalize_mac(token)
    if m then
     local item={mac=m,ip=ip,name=name,section=section,managed=section:match('^homehub_')~=nil}
     if not byMac[m] then list[#list+1]=item end
     byMac[m]=item
    end
   end
  end
 end)
 return list,byMac
end
local function normalize_bypass(raw)
 local out,seen={},{}
 local function addv(v)
  local ip=lan_ip(v)
  if ip and not seen[ip] and #out<64 then seen[ip]=true;out[#out+1]=ip end
 end
 if type(raw)=='table' then
  for _,v in ipairs(raw) do addv(v) end
 elseif type(raw)=='string' then
  for v in raw:gmatch('[^,%s]+') do addv(v) end
 end
 return out
end
local function go_regex_escape(s)
 return (tostring(s or ''):gsub('([\\.%^%$%|%?%*%+%(%)%[%]%{%}])','\\%1'))
end
local function clean_domain(s)
 s=trim(s):lower():gsub('^%*%.',''):gsub('^%.','')
 if #s<3 or #s>253 or not s:match('^[%w%-%.]+$') or not s:find('%.') or s:find('%.%.') then return nil end
 if s:sub(1,1)=='-' or s:sub(-1)=='-' or s:match('%.%-') or s:match('%-%.') then return nil end
 return s
end
local rule_kinds={['domain-suffix']=true,['domain']=true,keyword=true,['ip-cidr']=true}
local rule_actions={proxy='Pick',direct='DIRECT',reject='REJECT'}
local apple_direct_domains={'amp-api-search-edge.apps.apple.com'}
local stable_services={
 {key='openai',label='OpenAI / Codex',group='OpenAIStable',domains={
  'openai.com','chatgpt.com','oaistatic.com','oaiusercontent.com','chatgpt.livekit.cloud'
 }},
 {key='claude',label='Claude',group='ClaudeStable',domains={
  'anthropic.com','claude.ai','claude.com','claudeusercontent.com'
 }},
 {key='gemini',label='Gemini',group='GeminiStable',domains={
  'gemini.google.com','aistudio.google.com','makersuite.google.com','gemini.google','aistudio.google','makersuite.google',
  'generativelanguage.googleapis.com','alkalimakersuite-pa.clients6.google.com','proactivebackend-pa.googleapis.com','geller-pa.googleapis.com',
  'deepmind.google','deepmind.com','ai.google.dev',
  'antigravity.google','aicode.googleapis.com','cloudcode-pa.googleapis.com','daily-cloudcode-pa.googleapis.com',
  'businessaicode.googleapis.com','businessaicode.us.rep.googleapis.com','businessaicode.eu.rep.googleapis.com','businessaicode.mtls.googleapis.com',
  'aiplatform.googleapis.com','aiplatform.us.rep.googleapis.com','aiplatform.eu.rep.googleapis.com','aiplatform.mtls.googleapis.com',
  'discoveryengine.googleapis.com','us-discoveryengine.googleapis.com','eu-discoveryengine.googleapis.com',
  'discoveryengine.mtls.googleapis.com','us-discoveryengine.mtls.googleapis.com','eu-discoveryengine.mtls.googleapis.com',
  'cloudresourcemanager.googleapis.com',
  'accounts.google.com','oauth2.googleapis.com','sts.googleapis.com','www.googleapis.com','storage.googleapis.com',
  'rep.googleapis.com','private.googleapis.com','restricted.googleapis.com','lh3.googleusercontent.com',
  'antigravity-hub-auto-updater-974169037036.us-central1.run.app','antigravity-cli-auto-updater-974169037036.us-central1.run.app'
 }},
 {key='google',label='Google',group='GoogleStable',domains={
  'google.com','google','google.dev','googleapis.com','googleusercontent.com','gstatic.com','ggpht.com'
 }}
}
local stable_def={}
for _,s in ipairs(stable_services) do stable_def[s.key]=s end

local function normalize_stable(p,names)
 local raw=type(p.stable)=='table' and p.stable or {}
 local hadStable=next(raw)~=nil
 local legacy=type(p.aiNode)=='string' and p.aiNode or ''
 local function has_name(name)
  if name==STATIC_NODE then return static_cfg()~=nil end
  if type(name)~='string' or name=='' then return false end
  if #names==0 then return true end
  for _,n in ipairs(names) do if n==name then return true end end
  return false
 end
 local defaultNode=legacy
 if not has_name(defaultNode) then defaultNode=names[1] or '' end
 local out={}
 for _,s in ipairs(stable_services) do
  local cur=type(raw[s.key])=='table' and raw[s.key] or {}
  local node=type(cur.node)=='string' and cur.node or ''
  if not has_name(node) then node=defaultNode end
  local enabled=cur.enabled
  if enabled==nil then enabled=hadStable and false or legacy~='' end
  if node=='' then enabled=false end
  out[s.key]={enabled=enabled==true,node=node}
 end
 p.stable=out
 p.aiNode=out.openai and out.openai.node or ''
 return out
end
local country_defs={
 {label='美国',keywords={'美国','美國'},filter='美国|美國'},
 {label='日本',keywords={'日本'},filter='日本'},
 {label='德国',keywords={'德国','德國'},filter='德国|德國'},
 {label='英国',keywords={'英国','英國'},filter='英国|英國'},
 {label='阿联酋',keywords={'阿联酋','迪拜'},filter='阿联酋|迪拜'},
 {label='印度尼西亚',keywords={'印度尼西亚','印尼'},filter='印度尼西亚|印尼'},
 {label='印度',keywords={'印度'},filter='印度([^尼]|$)'},
 {label='巴西',keywords={'巴西'},filter='巴西'},
 {label='南非',keywords={'南非','非洲','约翰内斯堡'},filter='南非|非洲|约翰内斯堡'},
 {label='瑞典',keywords={'瑞典'},filter='瑞典'},
 {label='墨西哥',keywords={'墨西哥'},filter='墨西哥'},
 {label='台湾',keywords={'台湾','台灣'},filter='台湾|台灣'},
 {label='香港',keywords={'香港'},filter='香港'},
 {label='澳门',keywords={'澳门','澳門'},filter='澳门|澳門'},
 {label='新加坡',keywords={'新加坡'},filter='新加坡'},
 {label='韩国',keywords={'韩国','韓國'},filter='韩国|韓國'},
 {label='加拿大',keywords={'加拿大'},filter='加拿大'},
 {label='澳大利亚',keywords={'澳大利亚','澳洲'},filter='澳大利亚|澳洲'},
 {label='新西兰',keywords={'新西兰'},filter='新西兰'},
 {label='法国',keywords={'法国'},filter='法国'},
 {label='荷兰',keywords={'荷兰'},filter='荷兰'},
 {label='瑞士',keywords={'瑞士'},filter='瑞士'},
 {label='意大利',keywords={'意大利'},filter='意大利'},
 {label='西班牙',keywords={'西班牙'},filter='西班牙'},
 {label='土耳其',keywords={'土耳其'},filter='土耳其'},
 {label='俄罗斯',keywords={'俄罗斯'},filter='俄罗斯'},
 {label='马来西亚',keywords={'马来西亚'},filter='马来西亚'},
 {label='泰国',keywords={'泰国'},filter='泰国'},
 {label='越南',keywords={'越南'},filter='越南'},
 {label='菲律宾',keywords={'菲律宾'},filter='菲律宾'},
 {label='阿根廷',keywords={'阿根廷'},filter='阿根廷'},
 {label='智利',keywords={'智利'},filter='智利'},
 {label='哥伦比亚',keywords={'哥伦比亚'},filter='哥伦比亚'},
 {label='以色列',keywords={'以色列'},filter='以色列'},
 {label='爱尔兰',keywords={'爱尔兰'},filter='爱尔兰'},
 {label='芬兰',keywords={'芬兰'},filter='芬兰'},
 {label='挪威',keywords={'挪威'},filter='挪威'},
 {label='丹麦',keywords={'丹麦'},filter='丹麦'},
 {label='奥地利',keywords={'奥地利'},filter='奥地利'},
 {label='比利时',keywords={'比利时'},filter='比利时'},
 {label='波兰',keywords={'波兰'},filter='波兰'},
 {label='葡萄牙',keywords={'葡萄牙'},filter='葡萄牙'},
 {label='希腊',keywords={'希腊'},filter='希腊'},
 {label='埃及',keywords={'埃及'},filter='埃及'},
 {label='尼日利亚',keywords={'尼日利亚'},filter='尼日利亚'},
 {label='肯尼亚',keywords={'肯尼亚'},filter='肯尼亚'}
}
local function detect_country(name)
 if type(name)~='string' then return nil end
 for _,d in ipairs(country_defs) do
  for _,kw in ipairs(d.keywords) do if name:find(kw,1,true) then return d end end
 end
 return nil
end
local function country_by_label(label)
 for _,d in ipairs(country_defs) do if d.label==label then return d end end
 return nil
end
local function country_list(proxies)
 local counts={}
 for _,v in ipairs(proxies or {}) do
  local name=type(v)=='table' and v.name or tostring(v)
  local d=detect_country(name)
  if d then counts[d.label]=(counts[d.label] or 0)+1 end
 end
 local out={}
 for _,d in ipairs(country_defs) do if counts[d.label] then out[#out+1]={label=d.label,count=counts[d.label],filter=d.filter} end end
 return out
end
local function provider_names()
 local out={}
 for _,v in ipairs(api('/providers/proxies/provider').proxies or {}) do out[#out+1]=v.name end
 return out
end
local function normalize_rules(raw)
 local out={}
 if type(raw)~='table' then return out end
 for _,r in ipairs(raw) do
  if #out>=100 then break end
  if type(r)=='table' and rule_kinds[tostring(r.kind or '')] and rule_actions[tostring(r.action or '')] then
   local kind,val,act=tostring(r.kind),tostring(r.value or ''),tostring(r.action)
   if kind=='ip-cidr' then
    val=ipv4cidr(val)
   elseif kind=='keyword' then
    val=trim(val):lower()
    if #val<1 or #val>64 or not val:match('^[%w%-%._]+$') then val=nil end
   else
    val=clean_domain(val)
   end
   if val then out[#out+1]={kind=kind,value=val,action=act} end
  end
 end
 return out
end
local function tailscale_state()
 local meta=lan_info()
 local sys=system_info()
 if not ok('command -v tailscale') then
  return {installed=false,state='NotInstalled',enabled=false,online=false,ip='',hostname=sys.hostname,relay='',peers=0,subnet=meta.subnet,subnetApproved=false,authUrl=''}
 end
 local s=parse(run('tailscale status --json'))
 local self=s.Self or {}
 local ips=self.TailscaleIPs or {}
 local allowed={}
 for _,v in ipairs(self.AllowedIPs or {}) do allowed[v]=true end
 local peers=0
 for _ in pairs(s.Peer or {}) do peers=peers+1 end
 local subnet=meta.subnet
 local state=s.BackendState or 'Stopped'
 return {installed=true,state=state,enabled=state=='Running' or state=='Starting' or state=='NeedsLogin',online=state=='Running' and self.Online~=false,ip=ips[1] or '',hostname=self.HostName or sys.hostname,relay=self.Relay or '',peers=peers,subnet=subnet,subnetApproved=allowed[subnet]==true,authUrl=s.AuthURL or ''}
end
local function usb_state(network)
 local disks={}
 local mounts=read('/proc/mounts')
 for device in run('ls -1 /sys/class/block | grep -E "^sd[a-z]+[0-9]*$"'):gmatch('%S+') do
  local path='/sys/class/block/'..device
  if run('readlink -f '..path):find('/usb%d+/') and not ok('ls '..path..'/'..device..'*/partition') then
   local mount='/mnt/homeusb/'..device
   local format=mounts:match('/dev/'..device..' '..mount..' (%S+)')
   local available=format and run('df -k '..mount.." | tail -1 | awk '{print $4}'") or ''
   disks[#disks+1]={device=device,format=format or '',size=num(path..'/size')*512,free=(tonumber(available) or 0)*1024}
  end
 end
 local preference=read(dir..'usb-priority')
 local device=network.l3_device or network.device or ''
 local driver=''
 if device:match('^[%w_.-]+$') then driver=run('readlink /sys/class/net/'..device..'/device/driver'):match('([^/]+)$') or '' end
 return {disks=disks,enabled=read(dir..'usb-disabled')=='',share=read(dir..'usb-share')~='',write=read(dir..'usb-write')~='',
  backup=read(dir..'usb-backup-disabled')=='',
  running=ok('pidof ksmbd.mountd'),storageReady=ok('test -d /sys/module/usb_storage'),
  netReady=ok('test -d /sys/module/ipheth && test -d /sys/module/rndis_host'),
  up=network.up or false,driver=driver,preferred=preference~='' and preference or 'auto',
  ip=((network['ipv4-address'] or {})[1] or {}).address or ''}
end

local function usb_change(action,value)
 if action=='usbPair' then
  if not ok('idevicepair pair') then return err('请解锁 iPhone，点“信任”并输入锁屏密码，再点配对') end
 elseif action=='usbDisk' then
  local operation,device=value:match('^(%a+):(sd%l+%d*)$')
  if operation~='mount' and operation~='eject' then return err('无效的分区') end
  if not ok('test -b /dev/'..device) then return err('设备已拔出，请刷新') end
  if not ok(dir..'usb-disk '..operation..' '..device) then
   return err(operation=='mount' and '挂载失败，请检查磁盘格式和文件系统' or '分区正在使用，请关闭文件后重试')
  end
 elseif action=='usbPriority' then
  if value~='auto' and value~='usbwan' and value~='office_tmp' then return err('无效的联网方式') end
  local before=read(dir..'usb-priority')
  write(dir..'usb-priority',value)
  if not ok(dir..'usb-net') then
   if before=='' then os.remove(dir..'usb-priority') else write(dir..'usb-priority',before) end
   return err('切换失败，请检查上游连接')
  end
 elseif action=='usbNet' or action=='usbShare' then
  if value~='on' and value~='off' then return err('无效的开关状态') end
  local sharing=action=='usbShare'
  local flag=dir..(sharing and 'usb-share' or 'usb-disabled')
  local before=read(flag)
  if (value=='on')==sharing then write(flag,'1') else os.remove(flag) end
  local command=dir..(sharing and 'usb-disk share' or 'usb-net')
  if not ok(command) then
   if before=='' then os.remove(flag) else write(flag,before) end
   ok(command)
   return err('切换失败，已恢复设置')
  end
 elseif action=='usbWrite' then
  if value~='on' and value~='off' then return err('无效的开关状态') end
  local ro=value=='on' and 'no' or 'yes'
  if not ok('uci -q set ksmbd.homeusb.read_only='..ro..' && uci -q commit ksmbd') then return err('保存共享设置失败') end
  if value=='on' then write(dir..'usb-write','1') else os.remove(dir..'usb-write') end
  if ok('pidof ksmbd.mountd') then ok('/etc/init.d/ksmbd restart') end
 elseif action=='usbBackup' then
  if value~='on' and value~='off' then return err('无效的开关状态') end
  if value=='on' then os.remove(dir..'usb-backup-disabled') else write(dir..'usb-backup-disabled','1') end
 else return err('未知 USB 操作') end
 return {ok=true}
end

local function ensure_backup_conf()
 local f='/etc/sysupgrade.conf'
 local s=read(f)
 local marker='# homehub backup paths'
 local paths={
  '/etc/homehub/',
  '/etc/homeproxy/config.yaml',
  '/etc/homeproxy/nodes.yaml',
  '/etc/homeproxy/run',
  '/etc/homeproxy/previous.yaml',
  '/etc/init.d/homehub',
  '/etc/init.d/homeusb',
  '/etc/hotplug.d/block/92-homeusb',
  '/etc/hotplug.d/iface/92-homeusb',
  '/etc/hotplug.d/net/92-homeusb',
  '/usr/libexec/rpcd/cudyhub',
  '/usr/share/rpcd/acl.d/cudyhub.json',
  '/usr/share/luci/menu.d/cudyhub.json',
  '/www/luci-static/resources/view/cudyhub.js',
  '/www/luci-static/resources/homehub/',
  '/etc/crontabs/root',
  '/etc/sysupgrade.conf'
 }
 local have={}
 for line in s:gmatch('[^\n]+') do have[trim(line)]=true end
 local add={}
 if not have[marker] then add[#add+1]=marker end
 for _,path in ipairs(paths) do if not have[path] then add[#add+1]=path end end
 if #add==0 then return end
 local prefix=s:gsub('%s+$','')
 write(f,(prefix~='' and (prefix..'\n') or '')..table.concat(add,'\n')..'\n')
end

local function make_backup()
 ensure_backup_conf()
 local f=tmp..'homehub-backup.tar.gz'
 os.remove(f)
 if not ok('/sbin/sysupgrade -b '..q(f)..' >/tmp/homehub-backup.log 2>&1') then return nil,'配置备份失败' end
 local h=io.open(f,'rb')
 if not h then return nil,'配置备份失败' end
 local sz=h:seek('end')
 h:close()
 if not sz or sz<100 then os.remove(f);return nil,'配置备份文件为空' end
 return f,sz
end

local function backup_download()
 local f,sz=make_backup()
 if not f then return err(sz) end
 local data=read_bin(f)
 os.remove(f)
 if #data==0 then return err('配置备份失败') end
 write(tmp..'last-backup',tostring(os.time()))
 write(tmp..'last-backup-path','下载到本地')
 return {ok=true,filename='homehub-backup-'..os.date('%Y%m%d-%H%M%S')..'.tar.gz',data=b64encode(data),size=#data}
end

local function backup_usb()
 local f,sz=make_backup()
 if not f then return err(sz) end
 local target=nil
 for line in read('/proc/mounts'):gmatch('[^\n]+') do
  local dev,mnt=line:match('^(%S+) (%S+)')
  if mnt and mnt:match('^/mnt/homeusb/sd[%a-z]+%d+$') and ok('test -w '..q(mnt)) then target=mnt..'/homehub-backups';break end
 end
 if not target then os.remove(f);return err('未检测到可写的 USB 磁盘，请先插入并挂载') end
 if not ok('mkdir -p '..q(target)) then os.remove(f);return err('无法创建 USB 备份目录') end
 local name='homehub-backup-'..os.date('%Y%m%d-%H%M%S')..'.tar.gz'
 local dst=target..'/'..name
 if not ok('cp '..q(f)..' '..q(dst)) then os.remove(f);return err('写入 USB 失败，请检查磁盘空间') end
 os.remove(f)
 ok('chmod 600 '..q(dst))
 write(target..'/.homehub-last-backup',os.date('%Y-%m-%d'))
 ok('ls -1t '..q(target)..'/homehub-backup-*.tar.gz 2>/dev/null | tail -n +6 | while read x; do rm -f "$x"; done')
 write(tmp..'last-backup',tostring(os.time()))
 write(tmp..'last-backup-path',dst)
 return {ok=true,filename=name,path=dst}
end

local function collect_proxy_traffic()
 local r=api('/connections')
 if type(r)~='table' or type(r.connections)~='table' then return end
 local leases={}
 for mac,ip in read('/tmp/dhcp.leases'):gmatch('%d+ (%S+) (%S+) %S+') do leases[mac:lower()]=ip end
 local active,assocOk={},false
 for i=0,1 do
  local o=parse(run('ubus -t 2 call iwinfo assoclist '..q(j.stringify({device='phy0.'..i..'-ap0'}))))
  if type(o.results)=='table' then
   assocOk=true
   for _,x in ipairs(o.results) do
    local mac=tostring(x.mac or ''):lower()
    local ip=leases[mac]
    if mac~='' and ip and ipv4_number(ip) then active[mac]=ip end
   end
  end
 end
 if not assocOk then return end
 local old=parse(read(traffic_file))
 local oldMacs=type(old.macs)=='table' and old.macs or {}
 local oldConns=type(old.connections)=='table' and old.connections or {}
 local oldDevices=type(old.devices)=='table' and old.devices or {}
 local macs,devices,activeIps,resetIps,now={},{},{},{},os.time()
 for mac,ip in pairs(active) do
  activeIps[ip]=true
  local prev=oldMacs[mac]
  local keep=type(prev)=='table' and prev.ip==ip
  if not keep then resetIps[ip]=true end
  local d=keep and oldDevices[ip] or nil
  devices[ip]={
   down=type(d)=='table' and (tonumber(d.down) or 0) or 0,
   up=type(d)=='table' and (tonumber(d.up) or 0) or 0
  }
  macs[mac]={ip=ip,seen=now}
 end
 local nextConns={}
 for _,c in ipairs(r.connections) do
  local meta=type(c.metadata)=='table' and c.metadata or {}
  local ip=tostring(meta.sourceIP or '')
  if activeIps[ip] then
   local chains=type(c.chains)=='table' and c.chains or {}
   local direct=#chains==0
   for _,name in ipairs(chains) do if name=='DIRECT' or name=='REJECT' then direct=true end end
   if not direct then
    local id=type(c.id)=='string' and c.id or ''
    if id=='' then id=tostring(c.start or '')..':'..ip..':'..tostring(meta.destinationIP or '')..':'..tostring(meta.destinationPort or '') end
    local down=math.max(0,tonumber(c.download) or 0)
    local up=math.max(0,tonumber(c.upload) or 0)
    local prev=not resetIps[ip] and oldConns[id] or nil
    local baseDown=type(prev)=='table' and prev.ip==ip and (tonumber(prev.down) or 0) or 0
    local baseUp=type(prev)=='table' and prev.ip==ip and (tonumber(prev.up) or 0) or 0
    local dd=down>=baseDown and down-baseDown or 0
    local du=up>=baseUp and up-baseUp or 0
    local d=devices[ip]
    d.down=d.down+dd;d.up=d.up+du
    nextConns[id]={ip=ip,down=down,up=up}
   end
  end
 end
 write_private(traffic_file,j.stringify({updated=now,macs=macs,devices=devices,connections=nextConns}))
end

local function state()
 local lan=lan_info()
 local sys=system_info()
 local w,r=iface('wan'),iface('office_tmp')
 local phone=iface('usbwan')
 local usb=usb_state(phone)
 local route=run('ip -4 route show table 12011 default')
 if route=='' then route=run('ip -4 route show default') end
 local device=route:match('dev (%S+)')
 local a={}
 if device and device==phone.l3_device then a=phone;usb.source='usbwan'
 elseif device and device==w.l3_device then a=w;usb.source='wan'
 elseif device and device==r.l3_device then a=r;usb.source='office_tmp' end
 local n=api('/providers/proxies/provider')
 local nodes={}
 for _,v in ipairs(n.proxies or {}) do
  local h=v.history or {};local t=h[#h] or {}
  local cd=detect_country(v.name)
  nodes[#nodes+1]={name=v.name,delay=t.delay or 0,alive=v.alive,kind=v.type or '',country=cd and cd.label or ''}
 end
 local clients,stats,seenMac={},{},{}
 local fixedList,fixedByMac=dhcp_hosts()
 for i=0,1 do
  local o=parse(run('ubus call iwinfo assoclist \'{"device":"phy0.'..i..'-ap0"}\''))
  for _,x in ipairs(o.results or {}) do stats[x.mac:lower()]={band=i==0 and '2.4G' or '5G',rx=x.rx and x.rx.bytes,tx=x.tx and x.tx.bytes} end
 end
 for mac,ip,name in read('/tmp/dhcp.leases'):gmatch('%d+ (%S+) (%S+) (%S+)') do
  local m=mac:lower()
  local s=stats[m] or {}
  local fx=fixedByMac[m]
  s.mac=m;s.ip=ip;s.name=name=='*' and '设备' or name
  s.fixed=fx~=nil;s.fixedIp=fx and fx.ip or '';s.fixedManaged=fx and fx.managed or false
  clients[#clients+1]=s
  seenMac[m]=true
 end
 for _,fx in ipairs(fixedList) do
  if not seenMac[fx.mac] then
   clients[#clients+1]={mac=fx.mac,ip=fx.ip,name=fx.name~='' and fx.name or '设备',fixed=true,fixedIp=fx.ip,fixedManaged=fx.managed}
   seenMac[fx.mac]=true
  end
 end
 local proxyTraffic=parse(read(traffic_file))
 local proxyDevices=type(proxyTraffic.devices)=='table' and proxyTraffic.devices or {}
 for _,c in ipairs(clients) do
  local d=type(proxyDevices[c.ip])=='table' and proxyDevices[c.ip] or {}
  c.proxyTx=math.max(0,tonumber(d.down) or 0)
  c.proxyRx=math.max(0,tonumber(d.up) or 0)
 end
 local profiles={};for id,v in pairs(saved) do profiles[#profiles+1]={id=id,name=v.ssid} end
 local counters='/sys/class/net/br-lan/statistics/'
 local p=api('/proxies/Pick')
 local u=api('/proxies/Auto')
 local ca=api('/proxies/CountryAuto')
 local stableCfg=type(prefs.stable)=='table' and prefs.stable or {}
 if next(stableCfg)==nil and type(prefs.aiNode)=='string' and prefs.aiNode~='' then
  stableCfg={}
  for _,s in ipairs(stable_services) do stableCfg[s.key]={enabled=true,node=prefs.aiNode} end
 end
 local stableState={}
 for _,s in ipairs(stable_services) do
  local sc=type(stableCfg[s.key])=='table' and stableCfg[s.key] or {}
  local enabled=sc.enabled==true and type(sc.node)=='string' and sc.node~=''
  local now=''
  if enabled then
   local g=api('/proxies/'..s.group)
   now=g.now or ''
   if now=='COMPATIBLE' then now='' end
  end
  stableState[s.key]={enabled=enabled,node=type(sc.node)=='string' and sc.node or '',now=now}
 end
 local staticCfg=static_cfg()
 local staticInfo={available=staticCfg~=nil,name=STATIC_NODE,label=(staticCfg and staticCfg.label) or STATIC_LABEL,relay=(staticCfg and staticCfg.relay) or ''}
 if staticCfg then
  local g=api('/proxies/'..STATIC_GROUP)
  local pr=parse(read(tmp..'static-status'))
  local same=pr.host==staticCfg.server and tonumber(pr.port)==tonumber(staticCfg.port)
  staticInfo.address=staticCfg.server
  staticInfo.now=g.now or ''
  staticInfo.loaded=(g.now or '')==STATIC_NODE
  staticInfo.delay=same and tonumber(pr.delay) or 0
  staticInfo.checked=same and (tonumber(pr.time) or 0)>0
  staticInfo.ok=same and pr.ok==true
  staticInfo.time=same and (tonumber(pr.time) or 0) or 0
  staticInfo.error=same and type(pr.error)=='string' and pr.error or ''
 end
 local st=api('/providers/rules')
 local rules={}
 for _,id in ipairs({'cn-sites','non-cn','cn-ip'}) do local v=(st.providers or {})[id] or {};rules[id]={count=v.ruleCount,updated=v.updatedAt} end
 local aa=(st.providers or {}).ads or {};rules.ads={count=aa.ruleCount or 0,updated=aa.updatedAt or ''}
 local f1=(st.providers or {})['ads-global'] or {};local f2=(st.providers or {})['ads-compat'] or {};local fu=f1.updatedAt or '';if (f2.updatedAt or '')>fu then fu=f2.updatedAt or '' end;rules['ads-global']={count=(f1.ruleCount or 0)+(f2.ruleCount or 0),updated=fu}
 local online=usb.source~=nil and ok('ip route show table 10990 | grep -q homevpn') and p.now~=nil
 local wifi=parse(read(tmp..'temp.json')).ssid or ''
 local tempRaw=read('/sys/class/thermal/thermal_zone0/temp')
 local temp=temp_value(tempRaw)
 local tempValid=temp~=nil
 local mem=read('/proc/meminfo')
 local total=tonumber(mem:match('MemTotal:%s+(%d+)')) or 1
 local free=tonumber(mem:match('MemAvailable:%s+(%d+)')) or 0
 local hits=0
 for _,r in ipairs(api('/rules').rules or {}) do if r.proxy=='REJECT' and r.extra then hits=hits+(r.extra.hitCount or 0) end end
 local pauseUntil=tonumber(prefs.adsPauseUntil) or 0
 local now=os.time()
 local adsPaused=pauseUntil>now
 local lastBackup=tonumber(read(tmp..'last-backup')) or 0
 local boostUntil=tonumber(read(tmp..'boost-until')) or 0
 local netdiagAt=tonumber(read(tmp..'netdiag-running')) or 0
 local fanNow=num('/sys/class/thermal/cooling_device0/cur_state')
 local boostNow=boostUntil>now
 return {
  usb=usb,ap0=run('uci -q get wireless.default_radio0.ssid'),ap1=run('uci -q get wireless.default_radio1.ssid'),
  schedule=schedule_string(read(dir..'reboot-time')),hits=hits,online=online,wan=w.up or false,relay=r.up or false,ssid=wifi,active=read(dir..'active'),
  profiles=profiles,ip=((a['ipv4-address'] or {})[1] or {}).address,temp=temp,tempValid=tempValid,sensorError=tempValid and '' or '温度传感器读数异常',fan=fanNow,
  uptime=math.floor(tonumber(read('/proc/uptime'):match('^[%d.]+')) or 0),memory=math.floor((total-free)*100/total),
  free=tonumber(run("df -k /overlay | tail -1 | awk '{print $4}'")) or 0,rx=num(counters..'rx_bytes'),tx=num(counters..'tx_bytes'),
  clients=clients,nodes=nodes,selected=p.now,auto=u.now,countries=country_list(n.proxies),countryAuto=prefs.countryAuto or '',countryNow=ca.now or '',
  stable=stableState,static=staticInfo,aiNode=(stableState.openai and stableState.openai.node) or '',aiNow=(stableState.openai and stableState.openai.now) or '',aiFallback='Auto',
  info=n.subscriptionInfo or n.subscriptioninfo,rules=rules,customRules=normalize_rules(prefs.rules),
  ads=prefs.ads~=false,adsForeign=prefs.adsForeign~=false,adsBypass=normalize_bypass(prefs.adsBypass),
  adsPaused=adsPaused,adsPauseUntil=pauseUntil,adsPauseRemaining=math.max(0,pauseUntil-now),
  mode=prefs.mode or 'rule',white=prefs.white or '',black=prefs.black or '',direct=prefs.direct or '',
  tailscale=tailscale_state(),job=read(tmp..'job'),boost=boostNow,boostUntil=boostUntil,fanAuto=true,
  maintenance=tonumber(read(tmp..'maintenance-last')) or 0,
  backup={last=lastBackup,path=read(tmp..'last-backup-path') or '',enabled=read(dir..'usb-backup-disabled')==''},
  diagnosis=parse(read(tmp..'diag.json')),lan=lan,system=sys,
  events=read_events(20),snapshots=snapshot_items(),guard=guard_public(),
  thermal=thermal_public(prefs,tempRaw,fanNow,boostNow),notify=notify_public(),heal=heal_public(),
  netdiag=parse(read(tmp..'netdiag.json')),netdiagRunning=netdiagAt>0 and netdiagAt+120>now,
  snapshotMax=6
 }
end
local function scan()
 local list,seen={},{};local ours={[run('uci -q get wireless.default_radio0.ssid')]=1,[run('uci -q get wireless.default_radio1.ssid')]=1}
 for i=0,1 do
  local d='phy0.'..i..'-ap0'
  local v=parse(run('ubus -t 12 call iwinfo scan '..q(j.stringify({device=d}))))
  for _,x in ipairs(v.results or {}) do
   if valid(x.ssid,32) and x.mode=='Master' and (x.band==2 or x.band==5) and not ours[x.ssid] then
    local k=x.ssid..':'..x.band
    if not seen[k] or seen[k].signal<x.signal then
     local enc=x.encryption or {}
     local tags=table.concat(enc.authentication or {},',')
     local sec=not enc.enabled and 'none' or tags:find('psk') and 'psk2' or tags:find('sae') and 'sae' or 'unsupported'
     seen[k]={ssid=x.ssid,band=x.band,signal=x.signal,channel=x.channel,enc=sec}
    end
   end
  end
 end
 for _,x in pairs(seen) do list[#list+1]=x end
 table.sort(list,function(a,b)return a.signal>b.signal end)
 write(tmp..'scan',j.stringify(list));return {items=list}
end
local function stage(v)
 local u=require'uci'.cursor()
 local function section(c,t,n,opts)
  assert(u:set(c,n,t))
  for key,val in pairs(opts) do assert(u:set(c,n,key,val)) end
 end
 if v then
  local r=v.band==2 and 'radio0' or 'radio1'
  section('network','interface','office_tmp',{proto='dhcp',metric='80',ipv6='0'})
  local z=u:get('firewall','@zone[1]','network')
  if type(z)~='table' then z={'wan','wan6'} end
  local included=false
  for _,network in ipairs(z) do if network=='office_tmp' then included=true end end
  if not included then z[#z+1]='office_tmp';u:set('firewall','@zone[1]','network',z) end
  section('wireless','wifi-iface','office_tmp',{device=r,mode='sta',network='office_tmp',ssid=v.ssid,encryption=v.enc,key=v.key})
  if v.channel then u:set('wireless',r,'channel',tostring(v.channel)) end
  for _,s in ipairs({'wireless','firewall','network'}) do assert(u:save(s)) end
  ok('chmod 600 /tmp/.uci/wireless')
 end
 ok('ubus call network reload');ok('/etc/init.d/firewall reload');ok('wifi reload')
end
local function relay(v,keep_boot_retry,skip_guard,summary)
 if num(tmp..'changing')>os.time() then return err('请等待本次切换完成') end
 if run("uci changes | cut -d. -f1 | grep -E '^(network|wireless|firewall)$'")~='' then return err('请先处理高级设置中的待保存更改') end
 if not keep_boot_retry then
  if boot_retry_pending() then log_event('info','relay','已取消待执行的开机中继重试') end
  clear_boot_retry()
 end
 if not skip_guard then
  local sid,snapErr=snapshot_create('network',summary or '切换无线中继前自动快照')
  if not sid then return err(snapErr or '无法创建配置快照，已取消切换') end
  local token,guardErr=guard_begin('network','network',summary or '切换无线网络',network_guard_files,current_wifi_ssids())
  if not token then return err(guardErr or '无法创建配置保护，已取消切换') end
 end
 write(tmp..'changing',tostring(os.time()+50))
 local payload={}
 for kk,vv in pairs(v or {}) do payload[kk]=vv end
 payload._at=os.time()
 if not write_private(tmp..'link.json',j.stringify(payload)) then
  os.remove(tmp..'changing')
  if not skip_guard then guard_cancel('保存切换参数失败，已取消保护') end
  return err('无法保存切换参数，已取消切换')
 end
 write(tmp..'job','正在切换网络，约需半分钟')
 later('/usr/libexec/rpcd/cudyhub switch'..(keep_boot_retry and ' boot' or ''))
 return {ok=true,guard=guard_public()}
end
local function switch(boot_attempt)
 local v=parse(read(tmp..'link.json'))
 v._at=nil
 os.remove(tmp..'link.json')
 os.remove(tmp..'temp.json')
 if not v.ssid then
  stage(nil)
  os.remove(dir..'active')
  write(tmp..'job','已关闭中继，请接入 WAN 网线')
  log_event('ok','relay',boot_attempt and '系统启动时未配置已保存中继' or '已关闭无线中继')
  if not boot_attempt then guard_note_applied(nil,2) end
  return
 end
 local good=pcall(stage,v)
 if good then
  for i=1,22 do ok('sleep 1');if iface('office_tmp').up and i>=6 then break end end
 end
 local up=good and iface('office_tmp').up
 for _,n in ipairs({'network.office_tmp','wireless.office_tmp','firewall.@zone[1].network','wireless.radio0.channel','wireless.radio1.channel'}) do ok('uci -q revert '..q(n)) end
 ok('chmod 600 /var/run/wpa-supplicant-*-sta*.conf')
 if up then
  clear_boot_retry()
  write(tmp..'temp.json',j.stringify({ssid=v.ssid}))
  local saveWarning=''
  if v.remember then
   local id=v.id or tostring(os.time());v.id=id;saved[id]=v
   local savedOk=write_private(dir..'profiles',j.stringify(saved))
   if not savedOk then
    saved[id]=nil
    saveWarning='无线中继已连接，但保存配置失败'
   elseif not write_private(dir..'active',id) then
    saveWarning='无线中继已连接，但未能设置为开机自动连接'
   end
  end
  write(tmp..'job',saveWarning~='' and saveWarning or '无线中继已连接')
  if saveWarning~='' then
   log_event('warn','relay',saveWarning)
  else
   log_event('ok','relay',boot_attempt and '开机已自动连接保存的无线中继' or '无线中继已连接')
  end
  if not boot_attempt then guard_note_applied(nil,2) end
 else
  pcall(stage,nil)
  local rolledBack=false
  if not boot_attempt and guard_meta() then
   local done,rbErr=guard_rollback('中继连接失败，已恢复原配置',false,true)
   if done then
    rolledBack=true
   else
    write(tmp..'job','中继连接失败，自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80))
    log_event('err','relay','无线中继连接失败，且恢复保护配置失败')
    return
   end
  end
  if not rolledBack then write(tmp..'job','未能连接，已恢复原配置。请检查密码和信号') end
  if rolledBack then
   log_event('warn','relay','无线中继连接失败，已恢复保护前配置')
  else
   log_event('warn','relay',boot_attempt and '开机自动连接中继失败，已恢复有线模式' or '无线中继连接失败，已恢复有线模式')
  end
  if boot_attempt then
   local retries=tonumber(read(tmp..'boot-retry')) or 0
   local delays={20,45}
   if retries<#delays then
    retries=retries+1
    mark_boot_retry(retries)
    local delay=delays[retries]
    write(tmp..'job','无线中继暂未连接，'..delay..' 秒后自动重试（'..retries..'/'..#delays..'）')
    log_event('info','relay','无线中继暂未连接，将在 '..delay..' 秒后自动重试')
    later('sleep '..delay..'; /usr/libexec/rpcd/cudyhub bootretry')
   else
    clear_boot_retry()
    log_event('warn','relay','无线中继自动重试次数已用尽')
   end
  end
 end
end
local function heal_save(st)
 if type(st)=='table' and next(st)~=nil then
  write_private(heal_file,j.stringify(st))
 else
  os.remove(heal_file)
 end
end
local function watchdog_run()
 local p=parse(read(dir..'prefs'))
 local watchdogEnabled=not (type(p.watchdog)=='table' and p.watchdog.enabled==false)
 if guard_meta() or link_pending() or num(tmp..'changing')>os.time() or boot_retry_pending() then return end
 local uptime=tonumber(read('/proc/uptime'):match('^[%d.]+')) or 0
 if uptime<120 then return end
 local st=parse(read(heal_file))
 local hadState=next(st)~=nil
 local now=os.time()
 local reasonLabels={['no-route']='无默认路由',upstream='外网不可达',proxy='代理链路异常',core='代理核心异常',route='代理策略路由异常',dns='DNS 解析异常',node='代理线路不可用'}
 local healthy,reason=network_health()
 local reasonText=reasonLabels[reason] or '网络异常'
 if healthy then
  if not hadState then return end
  local changed=false
  local firstFail=tonumber(st.first_fail) or 0
  if firstFail>0 then
   local duration=math.max(0,now-firstFail)
   local actionAt=tonumber(st.last_action_at) or 0
   local repaired=actionAt>=firstFail and actionAt<=now
   local visible=st.offline_logged==true or st.offline_notified==true or duration>=180 or repaired
   if visible then
    local reasonLabel=reasonLabels[st.last_reason] or '网络异常'
    log_event('ok','heal','网络连接已恢复正常（原因：'..reasonLabel..'，持续 '..duration_text(duration)..(repaired and '；期间已自动修复' or '')..'）')
   end
   st.first_fail=0;st.offline_logged=false;st.offline_notified=false;st.offline_retry_at=0;changed=true
  end
  if (tonumber(st.healthy_since) or 0)==0 then
   st.healthy_since=now;changed=true
  end
  st.last_result='ok';st.last_reason='ok'
  if now-(tonumber(st.healthy_since) or 0)>=300 and ((tonumber(st.cycle) or 0)>0 or (tonumber(st.cooldown_until) or 0)>0 or (tonumber(st.stage) or 0)>0) then
   heal_save({})
   return
  end
  if changed then heal_save(st) end
  return
 end
 local changed=false
 if (tonumber(st.first_fail) or 0)==0 then st.first_fail=now;st.healthy_since=0;changed=true end
 if st.last_reason~=reason or st.last_result~='offline' then st.last_reason=reason;st.last_result='offline';changed=true end
 if not st.offline_logged and now-st.first_fail>=180 then
  st.offline_logged=true;changed=true
  log_event('warn','heal','连续约 3 分钟无法正常联网（原因：'..reasonText..'）')
 end
 local nc=notify_cfg()
 if nc.enabled and nc.url~='' and not st.offline_notified and now-st.first_fail>=nc.offlineMinutes*60 and now>=(tonumber(st.offline_retry_at) or 0) then
  local sent=notify_alert('offline','HomeHub 断网提醒','路由器已连续 '..nc.offlineMinutes..' 分钟无法正常联网（'..reasonText..'）。')
  if sent then st.offline_notified=true;st.offline_retry_at=0 else st.offline_retry_at=now+300 end
  changed=true
 end
 if changed then heal_save(st) end
 if not watchdogEnabled then return end
 if now-st.first_fail<180 then
  return
 end
 if now<(tonumber(st.cooldown_until) or 0) then
  return
 end
 if reason=='node' then
  local b=base_config()
  local port=tonumber(b['mixed-port']) or 7890
  local recovered,group=refresh_proxy_line(port)
  local cycle=(tonumber(st.cycle) or 0)+1
  st.cycle=cycle;st.stage=0
  st.last_action_at=now
  if recovered then
   st.cooldown_until=now+120
   st.last_action='刷新'..(group=='CountryAuto' and '国家自动' or '全球自动')..'线路并切换到可用节点'
   log_event('warn','heal','代理线路异常，已刷新自动节点并恢复')
  elseif group=='manual' then
   st.cooldown_until=now+300
   st.last_action='当前手动节点不可用，未自动切换'
   log_event('warn','heal','代理线路异常；当前为手动节点，未自动切换或重启核心')
  else
   st.cooldown_until=now+300
   st.last_action='自动节点复测后仍无可用线路'
   log_event('warn','heal','代理线路异常；自动节点复测后仍不可用，未重启核心')
  end
 elseif reason=='dns' then
  ok('/etc/init.d/dnsmasq restart')
  local cycle=(tonumber(st.cycle) or 0)+1
  st.cycle=cycle;st.stage=0
  if cycle>=2 then ok('/etc/init.d/homeproxy restart') end
  st.cooldown_until=now+math.min(3600,300*2^(math.min(cycle-1,4)))
  st.last_action=cycle>=2 and 'DNS 解析持续异常，已重启代理核心与 DNS' or 'DNS 解析异常，已重启 DNS 服务'
  st.last_action_at=now
  log_event('warn','heal',cycle>=2 and 'DNS 解析持续异常，已重启代理核心与 DNS 服务' or 'DNS 解析异常，已重启 DNS 服务')
 elseif reason=='core' or reason=='route' then
  ok('/etc/init.d/homeproxy restart')
  ok('/etc/init.d/dnsmasq restart')
  local cycle=(tonumber(st.cycle) or 0)+1
  st.cycle=cycle;st.stage=0
  local wait=math.min(3600,300*2^(math.min(cycle-1,4)))
  st.cooldown_until=now+wait
  st.last_action=reason=='core' and '代理核心异常，已重启代理核心与 DNS' or '策略路由异常，已重启代理核心与 DNS'
  st.last_action_at=now
  log_event('warn','heal',reason=='core' and '代理核心异常，已自动重启代理核心与 DNS 服务' or '代理策略路由异常，已自动重启代理核心与 DNS 服务')
 else
  local stage=tonumber(st.stage) or 0
  if stage==0 then
   local id=read(dir..'active')
   local prof=id~='' and saved[id] or nil
   if prof then
    local r=relay(prof,false,true)
    if type(r)=='table' and r.error then
     log_event('warn','heal','重连已保存中继失败：'..safe_text(r.error,80))
    else
     log_event('warn','heal','连续断网，已触发重连已保存中继')
    end
    st.last_action='重连已保存中继'
   else
    ok('ifup wan')
    if read(dir..'usb-disabled')=='' then ok('ifup usbwan') end
    ok('/etc/init.d/dnsmasq restart')
    log_event('warn','heal','连续断网，已重新拉起 WAN/USB 与 DNS 服务')
    st.last_action='续租 WAN/USB 与 DNS'
   end
   st.stage=1
   st.cooldown_until=now+120
  elseif stage==1 then
   ok('ubus call network reload')
   ok('ifup wan')
   if read(dir..'usb-disabled')=='' then ok('ifup usbwan') end
   ok('/etc/init.d/dnsmasq restart')
   log_event('warn','heal','连续断网，已重载网络配置并续租 WAN/DHCP')
   st.stage=2
   st.cooldown_until=now+120
   st.last_action='重载 WAN/DHCP'
  else
   ok('/etc/init.d/homeproxy restart')
   ok('/etc/init.d/dnsmasq restart')
   local cycle=(tonumber(st.cycle) or 0)+1
   st.cycle=cycle;st.stage=0
   local wait=math.min(7200,600*2^(math.min(cycle-1,4)))
   st.cooldown_until=now+wait
   st.last_action='重启代理核心与 DNS 服务'
   log_event('warn','heal','完整自愈流程未恢复网络，已重启代理核心；冷却 '..math.floor(wait/60)..' 分钟')
  end
  st.last_action_at=now
 end
 heal_save(st)
end
local function curl_public(url,proxyPort)
 local args='curl -4 -fsS --connect-timeout 3 --max-time 10 --max-filesize 65536'
 if proxyPort then
  args=args..' --proxy http://127.0.0.1:'..tonumber(proxyPort)..' --noproxy ""'
 else
  args=args..' --noproxy "*"'
 end
 return run(args..' '..q(url))
end
local function clean_ip(s)
 local ip=tostring(s or ''):match('(%d+%.%d+%.%d+%.%d+)')
 if ip and ipv4_number(ip) then return ip end
 return ''
end
local function probe_exit_direct()
 local body=curl_public('https://myip.ipip.net/json')
 local o=parse(body)
 local ip=clean_ip(type(o.data)=='table' and o.data.ip or o.ip or body)
 local region=''
 if type(o.data)=='table' and type(o.data.location)=='table' then region=safe_text(table.concat(o.data.location,' · '),80) end
 if ip=='' then
  body=curl_public('https://4.ipw.cn')
  ip=clean_ip(body)
 end
 if ip=='' then return {ok=false} end
 return {ok=true,ip=ip,region=region}
end
local function probe_exit_proxy(port)
 local body=curl_public('https://ipinfo.io/json',port)
 local o=parse(body)
 local ip=clean_ip(o.ip)
 local region=''
 if ip~='' then
  local parts={}
  for _,k in ipairs({'country','region','city'}) do if type(o[k])=='string' and o[k]~='' then parts[#parts+1]=o[k] end end
  region=safe_text(table.concat(parts,' · '),80)
 end
 if ip=='' then
  body=curl_public('https://api.ip.sb/geoip',port)
  o=parse(body);ip=clean_ip(o.ip)
  if ip~='' then
   local parts={}
   for _,k in ipairs({'country','city','isp'}) do if type(o[k])=='string' and o[k]~='' then parts[#parts+1]=o[k] end end
   region=safe_text(table.concat(parts,' · '),80)
  end
 end
 if ip=='' then return {ok=false} end
 return {ok=true,ip=ip,region=region}
end
local function proxy_probe_ok(port)
 return ok('curl -4 -fsS --connect-timeout 2 --max-time 5 --proxy http://127.0.0.1:'..tonumber(port)..' -o /dev/null http://www.gstatic.com/generate_204')
end
local function dns_probe()
 local d1=parse(run("curl -fsS --max-time 5 --unix-socket /var/run/homehub/api.sock 'http://localhost/dns/query?name=www.baidu.com&type=A'"))
 local d2=parse(run("curl -fsS --max-time 5 --unix-socket /var/run/homehub/api.sock 'http://localhost/dns/query?name=www.google.com&type=A'"))
 local ok1=d1.Status==0 and type(d1.Answer)=='table' and #d1.Answer>0
 local ok2=d2.Status==0 and type(d2.Answer)=='table' and #d2.Answer>0
 return ok1 and ok2,ok1,ok2
end
local function delay_probe(group,url)
 local path='/proxies/'..group..'/delay?timeout=6000&url='..url_encode(url)
 local d=parse(run('curl -fsS --max-time 10 --unix-socket /var/run/homehub/api.sock '..q('http://localhost'..path)))
 local n=tonumber(d.delay)
 return n and n>0 and n or 0
end
local function geo_from_ip(ip,port)
 local body=curl_public('https://ipinfo.io/'..ip..'/json',port)
 local o=parse(body)
 if type(o.ip)~='string' then return '' end
 local parts={}
 for _,k in ipairs({'country','city'}) do if type(o[k])=='string' and o[k]~='' then parts[#parts+1]=o[k] end end
 return safe_text(table.concat(parts,' · '),80)
end
local function service_probe(def,cur,port,mode)
 local function out(state,detail)
  return {key=def.key,label=def.label,state=state,detail=safe_text(detail,160)}
 end
 if mode=='direct' then return out('off','当前为全部直连模式，固定节点未启用') end
 if not cur or cur.enabled~=true then return out('off','未启用，跟随默认分流') end
 local locNames={US='美国',JP='日本',SG='新加坡',HK='中国香港',TW='中国台湾',GB='英国',DE='德国',FR='法国',NL='荷兰',CA='加拿大',AU='澳大利亚'}
 if def.key=='openai' or def.key=='claude' then
  local traceUrl=def.key=='openai' and 'https://chatgpt.com/cdn-cgi/trace' or 'https://claude.ai/cdn-cgi/trace'
  local body=curl_public(traceUrl,port)
  local ip=clean_ip(body:match('ip=([^%s]+)') or '')
  local loc=body:match('loc=([%w]+)') or ''
  if ip~='' then
   local place=loc~='' and (locNames[loc] or loc) or ''
   return out('ok',ip..(place~='' and (' · '..place) or ''))
  end
 elseif def.key=='google' then
  local body=curl_public('https://domains.google.com/checkip',port)
  local ip=clean_ip(body)
  if ip~='' then
   local region=geo_from_ip(ip,port)
   return out('ok',ip..(region~='' and (' · '..region) or ''))
  end
 end
 local fallback=def.key=='gemini' and 'https://gemini.google.com' or
  (def.key=='google' and 'https://www.google.com/generate_204' or
  (def.key=='claude' and 'https://claude.ai' or 'https://api.openai.com'))
 local delay=delay_probe(def.group,fallback)
 if delay>0 then return out('ok','线路可达 · 延迟 '..delay..' ms') end
 return out('warn','服务线路探测失败')
end
local function netdiag_run()
 write(tmp..'netdiag-running',tostring(os.time()))
 local s=state()
 local mode=s.mode or 'rule'
 local port=tonumber((base_config()['mixed-port'])) or 7890
 local direct=probe_exit_direct()
 local proxy=mode=='direct' and {ok=false,ip='',region=''} or probe_exit_proxy(port)
 local proxyOk=mode~='direct' and proxy.ok and proxy_probe_ok(port)
 local dnsOk,dnsCn,dnsGlobal=dns_probe()
 local items={}
 local function add(id,label,state,detail)
  items[#items+1]={id=id,label=label,state=state,detail=safe_text(detail,160)}
 end
 if direct.ok then
  add('cn','国内直连','ok','出口 IP '..direct.ip..(direct.region~='' and (' · '..direct.region) or ''))
 else
  add('cn','国内直连','err','国内直连探测失败')
 end
 if mode=='direct' then
  add('global','国外代理','warn','当前为全部直连模式，流量未经过代理')
 elseif proxy.ok and proxyOk then
  add('global','国外代理','ok','出口 IP '..proxy.ip..(proxy.region~='' and (' · '..proxy.region) or ''))
 else
  add('global','国外代理','err',proxy.ok and '代理端口连通异常' or '代理出口探测失败')
 end
 add('dns','DNS 解析',dnsOk and 'ok' or 'err',dnsOk and '国内与国外 DNS 解析正常' or ('国内解析'..(dnsCn and '正常' or '异常')..'，国外解析'..(dnsGlobal and '正常' or '异常')))
 local services={}
 for _,def in ipairs(stable_services) do
  local cur=(s.stable or {})[def.key]
  services[#services+1]=service_probe(def,cur,port,mode)
 end
 local errs,warns=0,0
 for _,it in ipairs(items) do
  if it.state=='err' then errs=errs+1 elseif it.state=='warn' then warns=warns+1 end
 end
 for _,it in ipairs(services) do if it.state=='warn' or it.state=='err' then warns=warns+1 end end
 local summary=errs>0 and ('发现 '..errs..' 项异常') or (warns>0 and '核心正常，部分线路建议关注' or '出口与分流正常')
 local report={
  time=os.time(),ok=errs==0,summary=summary,
  exit={direct={ip=direct.ip or '',region=direct.region or ''},proxy={ip=proxy.ip or '',region=proxy.region or ''}},
  items=items,services=services
 }
 write_private(tmp..'netdiag.json',j.stringify(report))
 os.remove(tmp..'netdiag-running')
 write(tmp..'job','网络诊断完成：'..summary)
 if errs>0 then log_event('warn','system','网络诊断发现 '..errs..' 项异常') end
 return report
end
local function netdiag_start()
 local running=tonumber(read(tmp..'netdiag-running')) or 0
 if running>0 and running+120>os.time() then return err('网络诊断正在进行，请稍候') end
 write(tmp..'netdiag-running',tostring(os.time()))
 write(tmp..'job','正在执行网络诊断')
 later('/usr/libexec/rpcd/cudyhub netdiag')
 return {ok=true}
end
local function periodic()
 trim_events()
 local guardResult=guard_check(nil)
 thermal_apply()
 if guardResult=='rolled_back' or guardResult=='failed' then return end
 if not guard_meta() and num(tmp..'changing')<=os.time() and not ok('pidof dnsmasq') then
  local last=tonumber(read(tmp..'dns-restart')) or 0
  if os.time()-last>=300 then
   write(tmp..'dns-restart',tostring(os.time()))
   if ok('/etc/init.d/dnsmasq restart') then log_event('warn','heal','DNS 服务未运行，已尝试自动重启') end
  end
 end
 if not pcall(notification_checks) then log_event('warn','notify','通知检查异常，将在下一轮重试') end
 if not pcall(watchdog_run) then log_event('warn','heal','自动修复检查异常，将在下一轮重试') end
end
local function rebuild(b,p,names,select)
 local provider=type(b)=='table' and type(b['proxy-providers'])=='table' and b['proxy-providers'].provider or nil
 if type(provider)~='table' then return err('缺少基础配置，请先导入订阅或恢复 base.json') end
 local providerUrl=type(provider.url)=='string' and provider.url or ''
 if providerUrl:find('provider%.example',1) or providerUrl:find('REPLACE_WITH_YOUR_SUBSCRIPTION_TOKEN',1,true) then
  return err('请先保存订阅地址，再应用代理设置')
 end
 local rules={}
 local function add(x)rules[#rules+1]=x end
 p.rules=normalize_rules(p.rules)
 p.adsBypass=normalize_bypass(p.adsBypass)
 p.adsPauseUntil=tonumber(p.adsPauseUntil) or 0
 if names==nil then names=provider_names() end
 local stable=normalize_stable(p,names)
 local staticConf=static_cfg()
 local sp=static_proxy()
 local dnsPrimary=''
 for _,s in ipairs(stable_services) do
  if stable[s.key].enabled and stable[s.key].node~='' and stable[s.key].node~=STATIC_NODE then dnsPrimary=stable[s.key].node;break end
 end
 if dnsPrimary=='' then dnsPrimary=names[1] or '' end
 local dnsBackup=''
 for _,n in ipairs(names) do if n~=dnsPrimary then dnsBackup=n;break end end
 if dnsBackup=='' then dnsBackup=dnsPrimary end
 local adPaused=p.adsPauseUntil>os.time()
 local bypass=p.adsBypass
 local function ad_rule(name)
  if #bypass==0 then return 'RULE-SET,'..name..',REJECT' end
  local conds={}
  for _,ip in ipairs(bypass) do conds[#conds+1]='(NOT,((SRC-IP-CIDR,'..ip..'/32)))' end
  conds[#conds+1]='(RULE-SET,'..name..')'
  return 'AND,('..table.concat(conds,',')..'),REJECT'
 end
 for _,r in ipairs(b.rules) do if r:match('^IP%-CIDR') then add(r) end end
 for s in (p.direct or ''):gmatch('[^,%s]+') do
  if not lan_ip(s) then return err('请输入当前局域网内的设备 IP') end
  add('SRC-IP-CIDR,'..s..'/32,DIRECT')
 end
 for _,k in ipairs({'white','black'}) do
  for s in (p[k] or ''):gmatch('[^,%s]+') do
   if not s:match('^[%w%-%.]+$') or not s:find('%.') or #s>253 then return err('请只填写域名，不含协议、路径或星号') end
   add('DOMAIN-SUFFIX,'..s:lower()..(k=='white' and ',DIRECT' or ',REJECT'))
  end
 end
 for _,r in ipairs(p.rules) do
  local target=rule_actions[r.action]
  if r.kind=='domain-suffix' then add('DOMAIN-SUFFIX,'..r.value..','..target)
  elseif r.kind=='domain' then add('DOMAIN,'..r.value..','..target)
  elseif r.kind=='keyword' then add('DOMAIN-KEYWORD,'..r.value..','..target)
  elseif r.kind=='ip-cidr' then add('IP-CIDR,'..r.value..','..target..',no-resolve') end
 end
 if not adPaused then
  if p.ads~=false then add(ad_rule('ads')) end
  if p.adsForeign~=false then add(ad_rule('ads-global'));add(ad_rule('ads-compat')) end
 end
 if p.mode~='all' and p.mode~='direct' then
  for _,d in ipairs(apple_direct_domains) do add('DOMAIN,'..d..',DIRECT') end
 end
 if p.mode~='direct' then
  for _,s in ipairs(stable_services) do
   local sc=stable[s.key]
   if sc.enabled and sc.node~='' then
    for _,d in ipairs(s.domains) do add('DOMAIN-SUFFIX,'..d..','..s.group) end
   elseif s.key=='gemini' then
    for _,d in ipairs(s.domains) do add('DOMAIN-SUFFIX,'..d..',Pick') end
   end
  end
 end
 if p.mode~='direct' then add('AND,((NETWORK,UDP),(DST-PORT,443)),REJECT') end
 if p.mode~='all' then
  add('RULE-SET,cn-sites,DIRECT')
  if p.mode~='direct' then add('RULE-SET,non-cn,Pick') end
  add('RULE-SET,cn-ip,DIRECT')
 end
 add(p.mode=='direct' and 'MATCH,DIRECT' or 'MATCH,Pick')
 b.rules=rules
 local countries=country_list(names)
 local chosen=nil
 if p.countryAuto and p.countryAuto~='' then
  if #names==0 then chosen=country_by_label(p.countryAuto) end
  if not chosen then
   for _,c in ipairs(countries) do if c.label==p.countryAuto then chosen=c;break end end
  end
  if not chosen then p.countryAuto='' end
 end
 if not chosen and select=='CountryAuto' and countries[1] then chosen=countries[1];p.countryAuto=chosen.label end
 local autoTemplate=nil
 for _,g in ipairs(b['proxy-groups'] or {}) do if g.name=='Auto' or g.type=='url-test' then autoTemplate=g;break end end
 autoTemplate=autoTemplate or {}
 local autoGroup={name='Auto',type='url-test',use={'provider'},url=autoTemplate.url or 'https://www.gstatic.com/generate_204',interval=1800,tolerance=50,lazy=true}
 local pickGroup={name='Pick',type='select',proxies={'Auto'},use={'provider'}}
 local groups={}
 if dnsPrimary~='' then
  groups[#groups+1]={name='DNS-Primary',type='select',use={'provider'},filter='^'..go_regex_escape(dnsPrimary)..'$'}
  if dnsBackup~='' and dnsBackup~=dnsPrimary then
   groups[#groups+1]={name='DNS-Backup',type='select',use={'provider'},filter='^'..go_regex_escape(dnsBackup)..'$'}
  end
 end
 groups[#groups+1]=pickGroup
 groups[#groups+1]=autoGroup
 if chosen then
  table.insert(pickGroup.proxies,'CountryAuto')
  groups[#groups+1]={name='CountryAuto',type='url-test',use={'provider'},filter=chosen.filter,url=autoGroup.url,interval=autoGroup.interval,tolerance=autoGroup.tolerance,lazy=true}
 end
 if sp then
  local relayFilter=nil
  if staticConf and staticConf.relay then
   for _,n in ipairs(names) do
    if n:find(staticConf.relay,1,true) then relayFilter=go_regex_escape(staticConf.relay);break end
   end
  end
  if not relayFilter then
   for _,n in ipairs(names) do
    if n:find('洛杉矶',1,true) then relayFilter='洛杉矶';break end
   end
  end
  if not relayFilter then
   relayFilter=names[1] and ('^'..go_regex_escape(names[1])..'$') or '.*'
  end
  groups[#groups+1]={name=STATIC_RELAY,type='url-test',use={'provider'},filter=relayFilter,url=autoGroup.url,interval=autoGroup.interval,tolerance=autoGroup.tolerance,lazy=true}
  groups[#groups+1]={name=STATIC_GROUP,type='select',proxies={STATIC_NODE}}
 end
 for _,s in ipairs(stable_services) do
  local sc=stable[s.key]
  if sc.enabled and sc.node~='' then
   if sc.node==STATIC_NODE then
    groups[#groups+1]={name=s.group,type='select',proxies={STATIC_NODE}}
   else
    groups[#groups+1]={name=s.group,type='select',use={'provider'},filter='^'..go_regex_escape(sc.node)..'$'}
   end
  end
 end
 if sp then b.proxies={sp} else b.proxies=nil end
 b['proxy-groups']=groups
 local dns=b.dns or {}
 dns.enable=true
 dns.ipv6=false
 dns['enhanced-mode']='fake-ip'
 dns['fake-ip-range']=dns['fake-ip-range'] or '198.19.0.1/16'
 dns['default-nameserver']={'223.5.5.5','119.29.29.29'}
 dns['proxy-server-nameserver']={'223.5.5.5','119.29.29.29'}
 dns['respect-rules']=false
 if dnsPrimary~='' then
  dns.nameserver={
   'https://1.1.1.1/dns-query#DNS-Primary',
   'https://8.8.8.8/dns-query#'..(dnsBackup~=dnsPrimary and 'DNS-Backup' or 'DNS-Primary')
  }
 else
  dns.nameserver={'https://dns.alidns.com/dns-query','https://doh.pub/dns-query'}
 end
 dns['nameserver-policy']={
  ['rule-set:cn-sites']={'https://dns.alidns.com/dns-query','https://doh.pub/dns-query'}
 }
 b.dns=dns
 b['tcp-concurrent']=true
 local provider=b['proxy-providers'] and b['proxy-providers'].provider
 if provider and provider['health-check'] then provider['health-check'].interval=3600 end
 local s=j.stringify(b):gsub('\\/','/')
 if not write_private(core..'candidate.yaml',s) then return err('无法写入候选配置') end
 if not ok('mihomo -t -d /etc/homeproxy -f /etc/homeproxy/candidate.yaml') then os.remove(core..'candidate.yaml');return err('配置检查失败，保留原设置') end
 local prevConfig=read(core..'config.yaml')
 local hadPrev=ok('test -e /etc/homeproxy/config.yaml')
 if not write_private(dir..'last-good',prevConfig) then os.remove(core..'candidate.yaml');return err('无法保存上次可用配置') end
 assert(os.rename(core..'candidate.yaml',core..'config.yaml'))
 if not write_private(dir..'prefs',j.stringify(p)) then
  local restored
  if hadPrev then
   restored=write_private(core..'config.yaml',prevConfig)
  else
   os.remove(core..'config.yaml')
   restored=not ok('test -e /etc/homeproxy/config.yaml')
  end
  if not restored then return err('保存偏好设置失败，且恢复原配置失败') end
  return err('保存偏好设置失败，已撤销本次配置修改')
 end
 later('/etc/init.d/homeproxy restart')
 if select then
  local payload=q(j.stringify({name=select}))
  later('sleep 3; curl -fsS --max-time 3 --unix-socket /var/run/homehub/api.sock -X PUT -H "Content-Type: application/json" -d '..payload..' http://localhost/proxies/Pick')
 end
 return {ok=true}
end
local function subscribe(url)
 if not valid(url,2048) or not url:match('^https://[%w%.%-]+[:/%?]') or url:find('[%s"\\]') then return err('请使用 HTTPS 订阅链接') end
 if pending_url()~='' then return err('另一份订阅正在校验') end
 if not write_private(tmp..'pending',j.stringify({url=url,at=os.time()})) then return err('无法准备订阅校验') end
 write(tmp..'job','正在校验订阅')
 later('/usr/libexec/rpcd/cudyhub import')
 return {ok=true}
end
local function import()
 local url=pending_url()
 if url=='' then
  write(tmp..'job','订阅校验已过期，请重新提交')
  return false
 end
 local b=base_config()
 local providers=b['proxy-providers']
 local provider=type(providers)=='table' and providers.provider or nil
 if type(provider)~='table' then
  write(tmp..'job','缺少基础配置模板，无法导入订阅')
  log_event('err','subscription','缺少基础配置模板，无法导入订阅')
  return false
 end
 local targetPath=core..'nodes.yaml'
 local previousNodes=read_bin(targetPath)
 local test=tmp..'validation/'
 ok('mkdir -p '..test..' && chmod 700 '..test)
 if not write_private(tmp..'fetch','url = "'..url..'"\n') then
  write(tmp..'job','无法准备订阅校验')
  log_event('err','subscription','无法准备订阅校验')
  return false
 end
 local good=ok('curl -gfsS --proto =https --max-time 25 --max-filesize 2097152 -A Clash.Meta -K '..tmp..'fetch -o '..test..'nodes.yaml')
 os.remove(tmp..'fetch')
 ok('chmod 600 '..q(test..'nodes.yaml'))
 if not good or not read(test..'nodes.yaml'):match('proxies%s*:') then
  write(tmp..'job','订阅下载失败，请检查地址或网络')
  log_event('err','subscription','订阅下载失败，继续使用原订阅')
  return false
 end
 local pc={port=0,mode='rule',['log-level']='silent',['external-controller-unix']=test..'verify.sock',['proxy-providers']={source={type='file',path='./nodes.yaml',['exclude-type']=provider['exclude-type'],['exclude-filter']=provider['exclude-filter'],override=provider.override}},['proxy-groups']={{type='select',name='check',use={'source'}}},rules={'MATCH,check'}}
 write_private(test..'config.yaml',(j.stringify(pc):gsub('\\/','/')))
 ok('mihomo -d '..test..' </dev/null 9>&- >/dev/null 2>&1 & echo $! >'..test..'pid; sleep 2')
 local obj=parse(run('curl -fsS --max-time 2 --unix-socket '..test..'verify.sock http://localhost/providers/proxies/source'))
 local pid=tonumber(read(test..'pid'))
 if pid and read('/proc/'..pid..'/cmdline'):find(test,1,true) then ok('kill '..pid) end
 if not obj.proxies or not obj.proxies[1] then
  write(tmp..'job','订阅内容无效或未包含可用节点')
  log_event('err','subscription','订阅内容无效或未包含可用节点')
  return false
 end
 local sid,snapErr=snapshot_create('subscription','更换订阅前自动快照')
 if not sid then
  write(tmp..'job','无法创建保护快照，已取消更换订阅')
  log_event('err','subscription','无法创建保护快照，已取消更换订阅')
  return false
 end
 provider.url=url;provider.path='./nodes.yaml'
 if not write_private(targetPath,read(test..'nodes.yaml')) then
  write(tmp..'job','写入订阅节点失败，继续使用原订阅')
  log_event('err','subscription','写入订阅节点失败，继续使用原订阅')
  return false
 end
 local result=rebuild(b,prefs,obj.proxies)
 if result.ok then
  if not write_private(dir..'base.json',j.stringify(b)) then
   write(tmp..'job','保存订阅地址失败，正在恢复原订阅')
   log_event('err','subscription','保存订阅地址失败，正在恢复原订阅')
   local snap=snapshot_meta(sid)
   if snap and restore_manifest(snapshot_dir..'/'..sid..'/files',snapshot_files,snap.manifest) then
    reload_config_state()
    ok('/etc/init.d/homeproxy restart')
    write(tmp..'job','保存订阅地址失败，已恢复原订阅')
    log_event('warn','subscription','已恢复原订阅配置')
   else
    write(tmp..'job','保存订阅地址失败，且恢复原配置失败')
    log_event('err','subscription','保存订阅地址失败，且恢复原配置失败')
   end
   return false
  end
  write(tmp..'job','订阅已更新')
  log_event('ok','subscription','订阅已校验并更新')
  return true
 end
 write(tmp..'job',result.error or '订阅配置校验失败')
 log_event('err','subscription','订阅配置校验失败，已继续使用原订阅')
 if previousNodes~='' then
  if not write_private(targetPath,previousNodes) then log_event('err','subscription','恢复原节点文件失败，请使用快照恢复') end
 else
  os.remove(targetPath)
 end
 return false
end

local function wifi(a)
 local x=parse(a.extra)
 if not valid(x.n0,32) or not valid(x.n1,32) then return err('无线名称需占用 1 至 32 个字节') end
 if x.key~='' and (not valid(x.key,63) or #x.key<8 or x.key:find('[^ -~]')) then return err('密码须为 8 至 63 位可打印英文字符') end
 if run('uci changes wireless')~='' or num(tmp..'changing')>os.time() then return err('无线设置正在变更，请稍后重试') end
 local u=require'uci'.cursor()
 if u:get('wireless','office_tmp') then return err('请先结束临时切换') end
 local sid,snapErr=snapshot_create('wifi','修改本机 Wi-Fi 前自动快照')
 if not sid then return err(snapErr or '无法创建保护快照，已取消修改') end
 local token,guardErr=guard_begin('wifi','wifi','修改本机 Wi-Fi',network_guard_files,{mode='wifi',n0=x.n0,n1=x.n1})
 if not token then return err(guardErr or '无法启用配置保护，已取消修改') end
 local committed=pcall(function()
  for i=0,1 do
   local s='default_radio'..i
   assert(u:set('wireless',s,'ssid',x['n'..i]))
   if x.key~='' then assert(u:set('wireless',s,'key',x.key)) end
  end
  assert(u:commit('wireless'))
 end)
 if not committed then
  ok('uci -q revert wireless')
  local done,rbErr=guard_rollback('写入无线配置失败',false,true)
  if not done then return err('保存无线设置失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
  return err('保存无线设置失败，已恢复原配置')
 end
 local active=saved[read(dir..'active')]
 if active then
  os.remove(tmp..'temp.json')
  local r=relay(active,false,true)
  if type(r)=='table' and r.error then
   local done,rbErr=guard_rollback('切换中继失败，已恢复原配置',false,true)
   if not done then return err('切换中继失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return r
  end
  return {ok=true,guard=guard_public()}
 end
 os.remove(tmp..'temp.json')
 write(tmp..'changing',tostring(os.time()+8))
 later('ubus call network reload; /etc/init.d/firewall reload; wifi reload')
 guard_note_applied(token,6)
 write(tmp..'job','无线设置已保存，正在验证连接')
 return {ok=true,guard=guard_public()}
end
local function schedule(v)
 local days,time=schedule_parts(v)
 if v~='off' and not days then return err('请选择有效的重启日期和时间') end
 local added,maintErr=ensure_maintenance_cron()
 if added==nil then return err(maintErr or '写入后台维护计划失败') end
 local oldLines=read_crontab_lines()
 local lines={}
 for _,line in ipairs(oldLines) do
  local ours=not line:match('^%s*#') and line:match('/sbin/reboot') and line:match('# homehub%-reboot%s*$')
  if not ours then lines[#lines+1]=line end
 end
 if v~='off' then lines[#lines+1]=time:sub(4,5)..' '..time:sub(1,2)..' * * '..table.concat(days,',')..' /sbin/reboot # homehub-reboot' end
 local oldTime=read(dir..'reboot-time')
 local hadTime=ok('test -e '..q(dir..'reboot-time'))
 if not write_private(dir..'reboot-time',v=='off' and 'off' or table.concat(days,',')..' '..time) then return err('保存定时重启计划失败') end
 if not write_crontab(lines) then
  if hadTime then write_private(dir..'reboot-time',oldTime) else os.remove(dir..'reboot-time') end
  return err('写入定时重启计划失败')
 end
 if not ok('/etc/init.d/cron enable') then
  write_crontab(oldLines)
  if hadTime then write_private(dir..'reboot-time',oldTime) else os.remove(dir..'reboot-time') end
  return err('启用 cron 服务失败，已恢复原定时计划')
 end
 if not ok('/etc/init.d/cron restart') then
  write_crontab(oldLines)
  if hadTime then write_private(dir..'reboot-time',oldTime) else os.remove(dir..'reboot-time') end
  ok('/etc/init.d/cron restart')
  return err('重启 cron 服务失败，已恢复原定时计划')
 end
 log_event('info','schedule',v=='off' and '已关闭定时重启' or ('已更新定时重启计划（每周 '..table.concat(days,',')..' '..time..'）'))
 return {ok=true}
end

local function diagnose(repair)
 local repaired={}
 local function note_repair(s) repaired[#repaired+1]=s end
 local function config_ok() return ok('mihomo -t -d /etc/homeproxy -f /etc/homeproxy/config.yaml') end
 local function proxy_ready()
  return ok('pidof mihomo') and ok("ip route show table 10990 | grep -q '^default'") and ok("ip rule show | grep -q '^10990:'")
 end
 local cfgok=config_ok()
 if repair and not cfgok then
  local lg=read(dir..'last-good')
  if lg~='' then
   write_private(core..'config.yaml',lg)
   if config_ok() then cfgok=true;note_repair('已恢复上次可用代理配置') end
  end
 end
 if repair and not proxy_ready() and config_ok() then
  ok('/etc/init.d/homeproxy restart')
  for _=1,15 do ok('sleep 1');if proxy_ready() then break end end
  note_repair('已重启代理服务')
 end
 if repair and not ok('pidof dnsmasq') then
  ok('/etc/init.d/dnsmasq restart');note_repair('已重启 DNS 服务')
 end
 if repair then
  local added,cronErr=ensure_maintenance_cron()
  if added==nil then log_event('err','system',cronErr or '写入后台维护计划失败') end
  if not ok('/etc/init.d/cron running') then
   if ok('/etc/init.d/cron start') then note_repair('已启动后台维护') end
  elseif added then
   if ok('/etc/init.d/cron restart') then note_repair('已启用后台维护任务') end
  end
 end
 local pnow=parse(read(dir..'prefs'))
 local pu=tonumber(pnow.adsPauseUntil) or 0
 if repair and pu>0 and pu<=os.time() then
  pnow.adsPauseUntil=0
  local r=rebuild(base_config(),pnow)
  if r.ok then prefs=pnow;note_repair('已恢复广告过滤');ok('sleep 4') end
 end
 local needAds=(pnow.ads~=false or pnow.adsForeign~=false) and not ((tonumber(pnow.adsPauseUntil) or 0)>os.time())
 if repair and needAds then
  local cfg=read(core..'config.yaml')
  if not cfg:find('RULE-SET,ads',1,true) then
   local r=rebuild(base_config(),pnow)
   if r.ok then prefs=pnow;note_repair('已重建广告与分流配置');ok('sleep 4') end
  end
 end
 local s=state()
 local items={}
 local function add(id,label,state,detail,optional)
  items[#items+1]={id=id,label=label,state=state,detail=detail,optional=optional==true}
 end
 local default=run('ip -4 route show default')
 local pingok=ok('ping -c 1 -W 1 223.5.5.5')
 local netstate=(s.online and (pingok or default~='')) and 'ok' or (default~='' and 'warn' or 'err')
 local netdetail=s.online and '已联网' or (default~='' and '上游已连接，代理链路待恢复' or '没有可用的默认路由')
 if s.usb and s.usb.source=='usbwan' then netdetail=netdetail..' · USB 联网'
 elseif s.usb and s.usb.source=='office_tmp' then netdetail=netdetail..' · 无线中继'
 elseif s.usb and s.usb.source=='wan' then netdetail=netdetail..' · 有线 WAN' end
 add('network','上网连接',netstate,netdetail)
 local pr=ok('pidof mihomo') and s.selected~=nil and s.selected~=''
 add('proxy','代理服务',pr and 'ok' or 'err',pr and ('Mihomo 运行中，当前节点 '..(s.selected or '—')) or 'Mihomo 未运行或 API 无响应')
 local rt=ok("ip route show table 10990 | grep -q '^default'") and ok("ip rule show | grep -q '^10990:'")
 add('route','代理路由',rt and 'ok' or 'err',rt and '策略路由表 10990 正常' or '策略路由表 10990 缺失')
 local dns1=parse(run("curl -fsS --max-time 5 --unix-socket /var/run/homehub/api.sock 'http://localhost/dns/query?name=www.baidu.com&type=A'"))
 local dns2=parse(run("curl -fsS --max-time 5 --unix-socket /var/run/homehub/api.sock 'http://localhost/dns/query?name=www.google.com&type=A'"))
 local dnsok=ok('pidof mihomo') and dns1.Status==0 and dns1.Answer and #dns1.Answer>0 and dns2.Status==0 and dns2.Answer and #dns2.Answer>0
 local ipv6cfg=read(core..'config.yaml')
 local dnssecure=ipv6cfg:find('nameserver-policy',1,true)~=nil and ipv6cfg:find('#DNS-',1,true)~=nil
 add('dns','DNS 解析与防泄露',(dnsok and dnssecure) and 'ok' or (dnsok and 'warn' or 'err'),
  dnsok and (dnssecure and '国内直连 DNS，国外加密 DNS 经代理' or 'DNS 可解析，但防泄露策略未生效') or 'DNS 解析异常，请检查 Mihomo')
 local v6off=ipv6cfg:find('"ipv6":false',1,true)~=nil and not ok("ip -6 route show default 2>/dev/null | grep -q .")
 add('ipv6','IPv6 防绕过',v6off and 'ok' or 'warn',v6off and '代理为纯 IPv4，固定节点服务不会走 IPv6' or '检测到 IPv6 配置或默认路由，建议保持纯 IPv4')
 local adcount=(s.rules and s.rules.ads and s.rules.ads.count or 0)
 local fgcount=(s.rules and s.rules['ads-global'] and s.rules['ads-global'].count or 0)
 local adstate='ok'
 local addetail='规则库正常，国内与国外广告规则均已加载'
 if s.adsPaused then
  adstate='warn'
  addetail='广告过滤临时暂停，剩余约 '..math.max(1,math.floor((s.adsPauseRemaining or 0)/60+0.999))..' 分钟'
 elseif not s.ads and not s.adsForeign then
  addetail='广告过滤当前已关闭'
 elseif adcount<=0 or fgcount<=0 then
  adstate='warn';addetail='部分规则库为空，请点击更新订阅和规则'
 end
 add('rules','规则与广告',adstate,addetail)
 local ts=s.tailscale or {}
 local tstate,tdetail='warn','Tailscale 已安装但当前关闭'
 if not ts.installed then tstate,tdetail='warn','Tailscale 未安装'
 elseif ts.online then
  tstate='ok';tdetail='Tailscale 已连接'..(ts.ip~='' and (' · '..ts.ip) or '')..(ts.subnetApproved and ' · 子网路由已生效' or ' · 子网路由待批准')
 elseif ts.state=='NeedsLogin' then tstate,tdetail='warn','Tailscale 等待登录授权'
 elseif ts.enabled then tstate,tdetail='warn','Tailscale 正在连接'
 end
 add('tailscale','远程访问',tstate,tdetail,true)
 local usb=s.usb or {}
 local ust,udet='warn','USB 联网已开启，当前未检测到手机或存储设备'
 if usb.up then ust='ok';udet='USB 联网已连接'..(usb.ip~='' and (' · '..usb.ip) or '')
 elseif #(usb.disks or {})>0 then ust='ok';udet='已挂载 '..#usb.disks..' 个 USB 存储分区'
 elseif not usb.enabled then ust,udet='warn','USB 联网已关闭'
 end
 add('usb','USB 联网与存储',ust,udet,true)
 local tempNum=tonumber(s.temp)
 local tempValid=s.tempValid==true or (s.tempValid==nil and tempNum~=nil and tempNum>0)
 local thermalCfg=thermal_settings(pnow)
 local tst='ok'
 local tdet
 if not tempValid then
  tst='err'
  tdet='CPU 温度传感器读数异常，无法确认散热状态'
 else
  local temp=tempNum or 0
  tdet='CPU '..string.format('%.1f',temp)..'°C，风扇 '..tostring(s.fan or 0)..'/4 档'
  if temp>=thermalCfg.thresholds[4] then tst='err';tdet=tdet..'，温度过高'
  elseif temp>=thermalCfg.thresholds[3] then tst='warn';tdet=tdet..'，温度偏高' end
 end
 if (tonumber(s.maintenance) or 0)+180<os.time() then
  if tst=='ok' then tst='warn' end
  tdet=tdet..' · 后台温控未更新'
 end
 add('fan','温度与风扇',tst,tdet)
 local fk=tonumber(s.free) or 0
 local sst=fk<15360 and 'err' or (fk<25600 and 'warn' or 'ok')
 add('space','系统空间',sst,'可写空间剩余 '..string.format('%.1f',fk/1024)..' MB')
 local bk=s.backup or {}
 local bst,bdet='warn','尚未创建配置备份'
 if (tonumber(bk.last) or 0)>0 then
  local age=os.time()-tonumber(bk.last)
  bst=age>7*86400 and 'warn' or 'ok'
  bdet='上次备份 '..os.date('%m-%d %H:%M',tonumber(bk.last))..(bk.path~='' and (' · '..bk.path) or '')
 end
 add('backup','配置备份',bst,bdet)
 local errs,warns=0,0
 for _,it in ipairs(items) do
  if it.state=='err' then errs=errs+1
  elseif it.state=='warn' and not it.optional then warns=warns+1 end
 end
 local summary=errs>0 and ('发现 '..errs..' 项异常') or (warns>0 and ('有 '..warns..' 项建议关注') or '全部正常')
 local report={time=os.time(),ok=errs==0,summary=summary,items=items,repaired=repaired}
 write(tmp..'diag.json',j.stringify(report))
 write(tmp..'job','体检完成：'..summary)
 return report
end

local function probe_static()
 local c=static_cfg()
 local out={time=os.time(),ok=false}
 if not c then
  out.error='未配置专属固定出口'
  write(tmp..'static-status',j.stringify(out))
  return out
 end
 out.host=c.server;out.port=tonumber(c.port)
 local path='/proxies/'..STATIC_GROUP..'/delay?url=https%3A%2F%2Fwww.gstatic.com%2Fgenerate_204&timeout=8000'
 local d=parse(run('curl -sS --max-time 12 --unix-socket /var/run/homehub/api.sock '..q('http://localhost'..path)))
 local delay=tonumber(d.delay)
 if delay and delay>0 then out.ok=true;out.delay=delay
 else out.error=type(d.message)=='string' and d.message or '连接超时或线路不可用' end
 write(tmp..'static-status',j.stringify(out))
 return out
end

local function fix_ip(action,opt)
 if action~='on' and action~='off' then return err('无效的固定 IP 操作') end
 local mac=normalize_mac(type(opt.mac)=='string' and opt.mac or '')
 if not mac then return err('设备 MAC 地址无效') end
 local u=require'uci'.cursor()
 local existing=nil
 u:foreach('dhcp','host',function(s)
  for token in tostring(s.mac or ''):gmatch('[^,%s]+') do
   if normalize_mac(token)==mac then existing=s break end
  end
 end)
 local managed=existing and existing['.name']:match('^homehub_')~=nil
 if action=='off' then
  if not existing then return {ok=true} end
  if not managed then return err('该绑定是在高级设置中创建的，请前往“绑定 IP”页面解除') end
  u:delete('dhcp',existing['.name'])
  assert(u:commit('dhcp'))
  if not ok('/etc/init.d/dnsmasq reload') then return err('已解除保存，但 DHCP 服务重载失败，请重试') end
  return {ok=true}
 end
 local meta=lan_info()
 local ip=lan_ip(type(opt.ip)=='string' and opt.ip or '')
 if not ip then return err('只能固定当前局域网设备的有效 IP') end
 if ip:sub(1,#meta.prefix)~=meta.prefix then return err('只能固定当前 DHCP 网段的 IP') end
 local last=tonumber(ip:match('%.(%d+)$'))
 if not last or last<meta.poolStart or last>meta.poolEnd or ip==meta.ip then return err('只能固定 DHCP 地址池内的 IP') end
 if existing and not managed then
  if existing.ip==ip then return {ok=true} end
  return err('该设备已在高级设置绑定其他 IP，请前往“绑定 IP”页面修改')
 end
 for lmac,lip in read('/tmp/dhcp.leases'):gmatch('%d+ (%S+) (%S+)') do
  if lip==ip and normalize_mac(lmac)~=mac then return err('该 IP 正被其他设备使用，请换一个') end
 end
 local owner=false
 u:foreach('dhcp','host',function(s)
  if s['.name']~=(existing and existing['.name'] or '') and type(s.ip)=='string' and s.ip==ip then
   local same=false
   for token in tostring(s.mac or ''):gmatch('[^,%s]+') do
    if normalize_mac(token)==mac then same=true end
   end
   if not same then owner=true end
  end
 end)
 if owner then return err('该 IP 已绑定其他设备') end
 local sec='homehub_'..mac:gsub(':','')
 if existing and existing['.name']~=sec then u:delete('dhcp',existing['.name']) end
 assert(u:set('dhcp',sec,'host'))
 u:set('dhcp',sec,'mac',mac)
 u:set('dhcp',sec,'ip',ip)
 local name=trim(type(opt.name)=='string' and opt.name or '')
 if #name>32 or not name:match('^[%w%-_%.]+$') then name='' end
 if name~='' then u:set('dhcp',sec,'name',name) else u:delete('dhcp',sec,'name') end
 assert(u:commit('dhcp'))
 if not ok('/etc/init.d/dnsmasq reload') then return err('已保存固定 IP，但 DHCP 服务重载失败，请重试') end
 return {ok=true}
end

local function snapshot_change(v,opt)
 opt=type(opt)=='table' and opt or {}
 local id=type(opt.id)=='string' and opt.id or ''
 if v=='create' then
  local sid,snapErr=snapshot_create('manual','手动创建配置快照')
  if not sid then return err(snapErr or '创建快照失败') end
  log_event('info','snapshot','已创建手动配置快照')
  return {ok=true,id=sid}
 elseif v=='delete' then
  local deleted,snapErr=snapshot_delete(id)
  if not deleted then return err(snapErr or '删除快照失败') end
  log_event('info','snapshot','已删除一份配置快照')
  return {ok=true}
 elseif v=='restore' then
  local m=snapshot_meta(id)
  if not m then return err('快照不存在或已损坏') end
  local sid,snapErr=snapshot_create('restore','恢复配置快照前自动快照',id)
  if not sid then return err(snapErr or '无法创建恢复前快照，已取消恢复') end
  local token,guardErr=guard_begin('network','restore','恢复配置快照',snapshot_files,{})
  if not token then return err(guardErr or '无法启用配置保护，已取消恢复') end
  if not restore_manifest(snapshot_dir..'/'..id..'/files',snapshot_files,m.manifest) then
   local done,rbErr=guard_rollback('恢复快照文件失败',true,true)
   if not done then return err('恢复快照文件失败，且自动回滚未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return err('恢复快照文件失败，已恢复到当前配置')
  end
  reload_config_state()
  if ok('test -e /etc/homeproxy/config.yaml') and not ok('mihomo -t -d /etc/homeproxy -f /etc/homeproxy/config.yaml') then
   local done,rbErr=guard_rollback('快照配置校验失败',true,true)
   if not done then return err('快照配置校验失败，且自动回滚未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return err('快照中的代理配置未通过校验，已恢复到当前配置')
  end
  local added,cronErr=ensure_maintenance_cron()
  if added==nil then
   local done,rbErr=guard_rollback('恢复后台维护计划失败',true,true)
   if not done then return err('恢复快照失败，且自动回滚未完成：'..safe_text(rbErr or cronErr or '请稍后重试',80)) end
   return err('恢复快照失败：'..safe_text(cronErr or '无法写入后台维护计划',80)..'，已恢复到当前配置')
  end
  os.remove(tmp..'temp.json')
  local expectedWifi=current_wifi_ssids()
  os.remove(tmp..'link.json');clear_boot_retry()
  write(tmp..'changing',tostring(os.time()+15))
  later('ubus call network reload; /etc/init.d/firewall reload; /etc/init.d/dnsmasq reload; wifi reload; /etc/init.d/homeproxy restart; /etc/init.d/cron restart; /etc/homehub/usb-net; (pidof ksmbd.mountd >/dev/null 2>&1 && /etc/init.d/ksmbd restart) || true; rm -f '..q(tmp..'changing')..'; /usr/libexec/rpcd/cudyhub relayresume')
  guard_note_applied(token,10,expectedWifi,(prefs.mode or 'rule')~='direct')
  log_event('info','snapshot','已恢复配置快照，正在重新加载服务')
  return {ok=true,guard=guard_public()}
 end
 return err('未识别的快照操作')
end

local function change(a)
 a=type(a)=='table' and a or {}
 local k=a.op;local v=a.value or ''
 if k=='guardHeartbeat' then return guard_heartbeat(v) end
 if k=='guard' then
  local opt=parse(a.extra)
  local token=type(opt.id)=='string' and opt.id or ''
  if v=='confirm' then return guard_confirm(token) end
  if v=='rollback' then
   local m=guard_meta()
   if not m or token~=m.id then return err('保护已结束或已失效，请刷新状态') end
   local changing=read(tmp..'changing')
   if changing~='' and (tonumber(changing) or 0)>os.time() then return err('配置正在应用中，请稍候再回滚') end
   local done,reason=guard_rollback('手动回滚',true,false)
   if not done then return err(reason or '回滚失败') end
   return {ok=true}
  end
  return err('未识别的保护操作')
 end
 local gm=guard_meta()
 if gm then
  if os.time()>=gm.deadline then guard_check(nil,true);gm=guard_meta() end
  if gm then return err('当前网络配置仍在 90 秒保护确认期，请先确认或立即回滚') end
 end
 if k=='usbPriority' then
  if v~='auto' and v~='usbwan' and v~='office_tmp' then return err('无效的联网方式') end
  local sid,snapErr=snapshot_create('network','调整联网优先级前自动快照')
  if not sid then return err(snapErr or '无法创建保护快照，已取消修改') end
  local token,guardErr=guard_begin('network','network','调整联网优先级',network_guard_files,{})
  if not token then return err(guardErr or '无法启用配置保护，已取消修改') end
  local res=usb_change(k,v)
  if res and res.error then guard_cancel('联网优先级修改失败，已取消保护');return res end
  guard_note_applied(token,2)
  return {ok=true,guard=guard_public()}
 end
 if k=='usbNet' then
  if v~='on' and v~='off' then return err('无效的开关状态') end
  local sid,snapErr=snapshot_create('network','切换 USB 联网前自动快照')
  if not sid then return err(snapErr or '无法创建保护快照，已取消修改') end
  local token,guardErr=guard_begin('network','network','切换 USB 联网',network_guard_files,{})
  if not token then return err(guardErr or '无法启用配置保护，已取消修改') end
  local res=usb_change(k,v)
  if res and res.error then
   local done,rbErr=guard_rollback('切换 USB 联网失败',false,true)
   if not done then return err('切换 USB 联网失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return res
  end
  guard_note_applied(token,2)
  return {ok=true,guard=guard_public()}
 end
 if k:match('^usb') then return usb_change(k,v)
 elseif k=='wifi' then return wifi(a)
 elseif k=='schedule' then return schedule(v)
 elseif k=='subscription' then return subscribe(v)
 elseif k=='events' then
  if v~='clear' then return err('未识别的事件操作') end
  os.remove(events_file)
  return {ok=true}
 elseif k=='thermal' then
  local cfg,valErr=thermal_validate(parse(a.extra))
  if not cfg then return err(valErr or '温控设置无效') end
  local p={}
  for kk,vv in pairs(prefs) do p[kk]=vv end
  p.thermal=cfg
  if not write_private(dir..'prefs',j.stringify(p)) then return err('保存温控设置失败') end
  prefs=p
  later('/usr/libexec/rpcd/cudyhub thermal')
  log_event('info','thermal','已更新温控阈值与风扇曲线')
  return {ok=true}
 elseif k=='notify' then
  if v=='save' then return notify_save(parse(a.extra))
  elseif v=='test' then return notify_test()
  elseif v=='clear' then return notify_clear()
  end
  return err('未识别的通知操作')
 elseif k=='netdiag' then
  if v~='run' then return err('未识别的诊断操作') end
  return netdiag_start()
 elseif k=='watchdog' then
  if v~='on' and v~='off' then return err('无效的自愈开关') end
  local p={}
  for kk,vv in pairs(prefs) do p[kk]=vv end
  p.watchdog={enabled=v=='on'}
  if not write_private(dir..'prefs',j.stringify(p)) then return err('保存自愈设置失败') end
  prefs=p
  log_event('info','heal',v=='on' and '已开启断网自动修复' or '已关闭断网自动修复')
  return {ok=true}
 elseif k=='snapshot' then
  return snapshot_change(v,parse(a.extra))
 elseif k=='node' then
  local pick=api('/proxies/Pick')
  for _,x in ipairs(pick.all or {}) do if x==v and api('/proxies/Pick','PUT',{name=v}) then return {ok=true} end end
  return err('节点不可用，请刷新列表')
 elseif k=='countryauto' then
  local names=provider_names()
  local found=nil
  for _,c in ipairs(country_list(names)) do if c.label==v then found=c;break end end
  if not found then return err('所选国家暂无可用节点') end
  local p=prefs
  if p.countryAuto==found.label then
   local pick=api('/proxies/Pick')
   for _,x in ipairs(pick.all or {}) do if x=='CountryAuto' and api('/proxies/Pick','PUT',{name='CountryAuto'}) then return {ok=true} end end
  end
  p.countryAuto=found.label
  return rebuild(base_config(),p,names,'CountryAuto')
 elseif k=='speed' then
  later('curl -fsS --max-time 45 --unix-socket /var/run/homehub/api.sock http://localhost/providers/proxies/provider/healthcheck')
  if static_cfg() then later('/usr/libexec/rpcd/cudyhub probe-static') end
 elseif k=='update' then
  write(tmp..'job','正在更新订阅和规则')
  later('/usr/libexec/rpcd/cudyhub refresh')
 elseif k=='diagnose' then
  return diagnose(v=='repair')
 elseif k=='adsPause' then
  local mins=tonumber(v) or 10
  if mins<1 or mins>120 then return err('暂停时间需在 1 至 120 分钟之间') end
  local p=prefs
  p.adsPauseUntil=os.time()+math.floor(mins*60)
  return rebuild(base_config(),p)
 elseif k=='adsResume' then
  local p=prefs
  p.adsPauseUntil=0
  return rebuild(base_config(),p)
 elseif k=='aiNode' then
  local p=prefs
  local names=provider_names()
  local stable=normalize_stable(p,names)
  if v=='' then
   stable.openai.enabled=false
  else
   if not valid(v,256) then return err('节点名称无效') end
   local found=false
   for _,n in ipairs(names) do if n==v then found=true;break end end
   local isStatic=v==STATIC_NODE and static_cfg()~=nil
   if #names>0 and not found and not isStatic then return err('节点不可用，请刷新列表') end
   stable.openai.node=v
   stable.openai.enabled=true
  end
  p.stable=stable
  p.aiNode=stable.openai.node or ''
  return rebuild(base_config(),p,names)
 elseif k=='stable' then
  local s=stable_def[v]
  if not s then return err('未识别的服务') end
  local p=prefs
  local names=provider_names()
  local stable=normalize_stable(p,names)
  local cur=stable[v]
  local opt=parse(a.extra)
  if opt.node~=nil then
   if not valid(opt.node,256) then return err('节点名称无效') end
   local found=false
   for _,n in ipairs(names) do if n==opt.node then found=true;break end end
   local isStatic=opt.node==STATIC_NODE and static_cfg()~=nil
   if #names>0 and not found and not isStatic then return err('节点不可用，请刷新列表') end
   cur.node=opt.node
  end
  if opt.enabled~=nil then
   cur.enabled=opt.enabled==true
   if cur.enabled and cur.node=='' then return err('请先选择固定节点') end
  end
  p.stable=stable
  p.aiNode=stable.openai and stable.openai.node or ''
  return rebuild(base_config(),p,names)
 elseif k=='fixip' then
  return fix_ip(v,parse(a.extra))
 elseif k=='backup' then
  if v=='download' then return backup_download()
  elseif v=='usb' then return backup_usb()
  end
  return err('未识别的备份操作')
 elseif k=='policy' then
  if not ({rule=true,all=true,direct=true})[v] then return err('模式无效') end
  local opt=parse(a.extra)
  local n={}
  for kk,vv in pairs(prefs) do n[kk]=vv end
  n.mode=v
  if opt.ads~=nil then n.ads=opt.ads~=false end
  if opt.adsForeign~=nil then n.adsForeign=opt.adsForeign~=false end
  if opt.rules~=nil then
   if type(opt.rules)~='table' or #opt.rules>100 then return err('规则数量不能超过 100 条') end
   local custom=normalize_rules(opt.rules)
   if #custom~=#opt.rules then return err('规则格式无效，请检查域名或 IP 网段') end
   n.rules=custom
  end
  for _,s in ipairs({'white','black','direct'}) do
   if opt[s]~=nil then
    if type(opt[s])~='string' or #opt[s]>3000 then return err('列表过长') end
    n[s]=opt[s]
   end
  end
  if opt.adsBypass~=nil then
   if type(opt.adsBypass)~='table' or #opt.adsBypass>64 then return err('广告例外设备过多') end
   local by,seen={},{}
   for _,x in ipairs(opt.adsBypass) do
    local ip=lan_ip(x)
    if not ip then return err('广告例外设备地址无效') end
    if not seen[ip] then seen[ip]=true;by[#by+1]=ip end
   end
   n.adsBypass=by
  end
  if n.adsBypass==nil then n.adsBypass={} end
  if type(n.aiNode)~='string' then n.aiNode='' end
  n.adsPauseUntil=tonumber(n.adsPauseUntil) or 0
  return rebuild(base_config(),n)
 elseif k=='boost' then
  local untilNow=tonumber(read(tmp..'boost-until')) or 0
  if untilNow>os.time() then return err('风扇已经在加速') end
  write(tmp..'boost-until',tostring(os.time()+60)); later('/etc/homehub/fan')
 elseif k=='tailscale' then
  if v=='up' then
   write(tmp..'job','正在启用 Tailscale')
   log_event('info','system','正在启用 Tailscale')
   later('/etc/homehub/tailscale-ctl up')
   return {ok=true}
  elseif v=='down' then
   log_event('info','system','正在关闭 Tailscale')
   later('/etc/homehub/tailscale-ctl down')
   return {ok=true}
  end
  return err('未识别的 Tailscale 操作')
 elseif k=='wired' then
  local sid,snapErr=snapshot_create('network','关闭无线中继前自动快照')
  if not sid then return err(snapErr or '无法创建保护快照，已取消切换') end
  local token,guardErr=guard_begin('network','network','关闭无线中继',network_guard_files,current_wifi_ssids())
  if not token then return err(guardErr or '无法启用配置保护，已取消切换') end
  os.remove(dir..'active')
  local res=relay(nil,false,true)
  if type(res)=='table' and res.error then
   local done,rbErr=guard_rollback('关闭中继失败，已恢复原配置',false,true)
   if not done then return err('关闭中继失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return res
  end
  return {ok=true,guard=guard_public()}
 elseif k=='saved' and saved[v] then
  return relay(saved[v],false,false,'切换已保存网络前自动快照')
 elseif k=='forget' and saved[v] then
  local activeId=read(dir..'active')
  if activeId==v then
   local sid,snapErr=snapshot_create('network','移除当前无线中继前自动快照')
   if not sid then return err(snapErr or '无法创建保护快照，已取消操作') end
   local token,guardErr=guard_begin('network','network','移除当前无线中继',network_guard_files,current_wifi_ssids())
   if not token then return err(guardErr or '无法启用配置保护，已取消操作') end
   local oldSaved=saved[v]
   saved[v]=nil
   if not write_private(dir..'profiles',j.stringify(saved)) then
    saved[v]=oldSaved
    guard_cancel('保存网络列表失败，已取消操作')
    return err('删除保存的网络失败')
   end
   os.remove(dir..'active')
   local res=relay(nil,false,true)
   if type(res)=='table' and res.error then
    local done,rbErr=guard_rollback('移除中继失败，已恢复原配置',false,true)
    if not done then return err('移除中继失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
    return res
   end
   return {ok=true,guard=guard_public()}
  end
  local oldSaved=saved[v]
  saved[v]=nil
  if not write_private(dir..'profiles',j.stringify(saved)) then
   saved[v]=oldSaved
   return err('删除保存的网络失败')
  end
  log_event('info','relay','已删除一份保存的无线网络')
 elseif k=='relay' then
  local x=parse(read(tmp..'scan'))[tonumber(v) or 0]
  local data=parse(a.extra)
  if not x or data.ssid~=x.ssid or data.band~=x.band then return err('扫描结果已变化，请重新扫描') end
  if x.enc=='unsupported' then return err('暂不支持此加密类型') end
  if x.band==5 and x.channel>=52 and x.channel<=144 then return err('此信道涉及雷达避让，请改用同一网络的 2.4G 频段') end
  if x.enc~='none' then
   if not valid(data.key,63) or #data.key<8 then return err('请输入 8 至 63 位无线密码') end
   x.key=data.key
  end
  x.remember=data.remember==true
  local sid,snapErr=snapshot_create('network','切换无线中继前自动快照')
  if not sid then return err(snapErr or '无法创建保护快照，已取消切换') end
  local token,guardErr=guard_begin('network','network','切换无线中继',network_guard_files,current_wifi_ssids())
  if not token then return err(guardErr or '无法启用配置保护，已取消切换') end
  if not x.remember then os.remove(dir..'active') end
  local res=relay(x,false,true)
  if type(res)=='table' and res.error then
   local done,rbErr=guard_rollback('切换中继失败，已恢复原配置',false,true)
   if not done then return err('切换中继失败，且自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
   return res
  end
  return {ok=true,guard=guard_public()}
 else return err('未识别的操作') end
 return {ok=true}
end
if arg[1]=='list' then print('{"status":{},"scan":{},"change":{"op":"str","value":"str","extra":"str"}}');return end
if arg[1]=='import' then
 local good,res=pcall(import)
 os.remove(tmp..'pending');os.remove(tmp..'fetch');os.remove(tmp..'validation/nodes.yaml')
 if good and res then
  write(tmp..'job','新订阅已启用')
 elseif not good then
  write(tmp..'job','订阅处理异常，请检查基础配置后重试')
  log_event('err','subscription','订阅处理异常，继续使用原订阅')
 elseif read(tmp..'job')=='正在校验订阅' or read(tmp..'job')=='' then
  write(tmp..'job','订阅校验失败，继续使用原订阅')
 end
 return
end
if arg[1]=='guardcheck' then guard_check(arg[2]);return end
if arg[1]=='thermal' then thermal_apply();return end
if arg[1]=='traffic' then collect_proxy_traffic();return end
if arg[1]=='maintain' then ensure_dir(tmp);periodic();return end
if arg[1]=='relayresume' then
 ensure_dir(tmp)
 local v=saved[read(dir..'active')]
 if type(v)~='table' then os.remove(tmp..'temp.json');return end
 local r=relay(v,false,true)
 if type(r)=='table' and r.error then
  if r.error:find('请等待本次切换',1,true) then
   later('sleep 8; /usr/libexec/rpcd/cudyhub relayresume')
  else
   log_event('warn','relay','自动恢复无线中继失败：'..safe_text(r.error,80))
   write(tmp..'job','自动恢复无线中继失败：'..safe_text(r.error,80))
  end
 else
  log_event('info','relay','正在重新连接保存的无线中继')
 end
 return
end
if arg[1]=='netdiag' then
 local good=pcall(netdiag_run)
 if not good then
  os.remove(tmp..'netdiag-running')
  write(tmp..'job','网络诊断异常，请稍后重试')
  log_event('warn','system','网络诊断执行异常')
 end
 return
end
if arg[1]=='croninit' then
 ensure_dir(tmp)
 local added,cronErr=ensure_maintenance_cron()
 if added==nil then log_event('err','system',cronErr or '写入后台维护计划失败') end
 if not ok('/etc/init.d/cron enable') or not ok('/etc/init.d/cron restart') then
  log_event('err','system','启用后台维护 cron 失败')
 end
 ok('/etc/init.d/homehub enable')
 ok('/etc/init.d/homeusb enable')
 ok('/etc/homehub/traffic </dev/null >/dev/null 2>&1 &')
 return
end
if arg[1]=='init' or arg[1]=='guardinit' then
 ensure_dir(tmp)
 local rollbackFailed=false
 if guard_meta() then
  local done,rbErr=guard_rollback('系统重启时恢复未确认配置',false,true,true)
  if done then
   write(tmp..'job','重启后已恢复未确认的网络配置')
  else
   rollbackFailed=true
   write(tmp..'job','重启后恢复未确认配置失败：'..safe_text(rbErr or '请稍后重试',80))
   log_event('err','guard','重启后恢复未确认配置失败，稍后由维护任务重试')
  end
 end
 local added,cronErr=ensure_maintenance_cron()
 if added==nil then log_event('err','system',cronErr or '写入后台维护计划失败') end
 if not ok('/etc/init.d/cron enable') or not ok('/etc/init.d/cron restart') then
  log_event('err','system','启用后台维护 cron 失败')
 end
 log_event('info','boot','HomeHub 服务已启动')
 if rollbackFailed then
  local gm=guard_meta()
  if gm then gm.deadline=0;write_private(guard_path..'/meta.json',j.stringify(gm)) end
  return
 end
 local v=saved[read(dir..'active')]
 if v then
  mark_boot_retry(0)
  relay(v,true,true)
 end
 return
end
if arg[1]=='boot' then
 local v=saved[read(dir..'active')]
 if v then mark_boot_retry(0);relay(v,true,true) end
 return
end
if arg[1]=='bootretry' then
 if not boot_retry_pending() then return end
 local v=saved[read(dir..'active')]
 if not v then clear_boot_retry();return end
 if guard_meta() then later('sleep 10; /usr/libexec/rpcd/cudyhub bootretry');return end
 local res=relay(v,true,true)
 if type(res)=='table' and res.error then
  if res.error:find('请等待本次切换') then
   later('sleep 10; /usr/libexec/rpcd/cudyhub bootretry')
  else
   clear_boot_retry()
   write(tmp..'job','无线中继重试已取消：'..res.error)
  end
 end
 return
end
if arg[1]=='switch' then
 local hadGuard=guard_meta()~=nil
 local good=pcall(switch,arg[2]=='boot')
 if not good then
  log_event('err','relay','网络切换过程异常，正在恢复保护配置')
  if hadGuard then
   local done,rbErr=guard_rollback('网络切换过程异常',false,true)
   if not done then write(tmp..'job','网络切换异常，自动恢复未完成：'..safe_text(rbErr or '请稍后重试',80)) end
  else
   write(tmp..'job','切换未完成，请重试')
  end
 end
 os.remove(tmp..'changing')
 return
end
if arg[1]=='refresh' then
 local nodes=ok('curl -fsS --max-time 40 -X PUT --unix-socket /var/run/homehub/api.sock http://localhost/providers/proxies/provider')
 local count=0;local list={'rules/ads','rules/ads-global','rules/ads-compat','rules/cn-sites','rules/non-cn','rules/cn-ip'}
 for _,id in ipairs(list) do
  if ok('curl -fsS --max-time 40 -X PUT --unix-socket /var/run/homehub/api.sock http://localhost/providers/'..id) then count=count+1 end
 end
 if count==#list then write(tmp..'job',nodes and '订阅和 '..#list..' 份规则已更新' or (#list..' 份规则已更新；节点订阅接口暂不可用，继续使用现有节点'))
 else write(tmp..'job','规则更新完成：成功 '..count..' / '..#list..' 份') end;return
end
if arg[1]=='probe-static' then probe_static();return end
if arg[1]=='call' then
 local f=({status=state,scan=scan,change=change})[arg[2]]
 local good,res=pcall(f,parse(io.read('*a')))
 print(j.stringify(good and res or err('操作未完成，请稍后重试')))
end
