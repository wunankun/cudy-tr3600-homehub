local j=require'luci.jsonc'
local dir='/etc/homehub/'
local tmp='/var/run/homehub/'
local core='/etc/homeproxy/'
local function read(f) local h=io.open(f);if not h then return '' end; local r=h:read('*a');h:close();return r end
local function read_bin(f) local h=io.open(f,'rb');if not h then return '' end; local r=h:read('*a');h:close();return r end
local function write(f,s) local h=assert(io.open(f..'.tmp','w'));assert(h:write(s));assert(h:close());assert(os.rename(f..'.tmp',f)) end
local function q(s) return "'"..tostring(s):gsub("'","'\\''").."'" end
local function run(c) local h=assert(io.popen(c..' 2>/dev/null'));local s=h:read('*a');h:close();return (s:gsub('%s+$','')) end
local function ok(c) return os.execute(c..' >/dev/null 2>&1')==0 end
local function later(c) ok('(sleep 1; '..c..') </dev/null 9>&- >/dev/null 2>&1 & true') end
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
local STATIC_LABEL='美国固定 ISP（Proxiware）'
local function static_cfg()
 local c=parse(read(dir..'static-node.json'))
 if type(c)~='table' or not valid(c.server,253) or not valid(c.username,255) or not valid(c.password,255) then return nil end
 local port=tonumber(c.port)
 if not port or port<1 or port>65535 then return nil end
 return c
end
local function static_proxy()
 local c=static_cfg()
 if not c then return nil end
 return {name=STATIC_NODE,type='socks5',server=c.server,port=tonumber(c.port),username=c.username,password=c.password,udp=false,['ip-version']='ipv4',['dialer-proxy']=STATIC_RELAY}
end
local function ipv4cidr(s)
 s=trim(s)
 if not s:find('/') then s=s..'/32' end
 local a,b,c,d,p=s:match('^(%d+)%.(%d+)%.(%d+)%.(%d+)/(%d+)$')
 if not a then return nil end
 for _,v in ipairs({a,b,c,d}) do if tonumber(v)>255 then return nil end end
 p=tonumber(p)
 if p<1 or p>32 then return nil end
 return tostring(tonumber(a))..'.'..tostring(tonumber(b))..'.'..tostring(tonumber(c))..'.'..tostring(tonumber(d))..'/'..tostring(p)
end
local function lan_ip(s)
 local c=ipv4cidr(s)
 if not c then return nil end
 local ip,p=c:match('^([^/]+)/(%d+)$')
 if p~='32' or not ip:match('^192%.168%.88%.%d+$') then return nil end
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
  'deepmind.google','deepmind.com','ai.google.dev'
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
 if not ok('command -v tailscale') then
  return {installed=false,state='NotInstalled',enabled=false,online=false,ip='',hostname='cudy-tr3600',relay='',peers=0,subnet='192.168.88.0/24',subnetApproved=false,authUrl=''}
 end
 local s=parse(run('tailscale status --json'))
 local self=s.Self or {}
 local ips=self.TailscaleIPs or {}
 local allowed={}
 for _,v in ipairs(self.AllowedIPs or {}) do allowed[v]=true end
 local peers=0
 for _ in pairs(s.Peer or {}) do peers=peers+1 end
 local subnet='192.168.88.0/24'
 local state=s.BackendState or 'Stopped'
 return {installed=true,state=state,enabled=state=='Running' or state=='Starting' or state=='NeedsLogin',online=state=='Running' and self.Online~=false,ip=ips[1] or '',hostname=self.HostName or 'cudy-tr3600',relay=self.Relay or '',peers=peers,subnet=subnet,subnetApproved=allowed[subnet]==true,authUrl=s.AuthURL or ''}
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
  write(dir..'usb-priority',value)
  if not ok(dir..'usb-net') then return err('切换失败，请检查上游连接') end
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
 if s:find(marker,1,true) then return end
 local add='\n'..marker..'\n'
  ..'/etc/homehub/\n'
  ..'/etc/homeproxy/config.yaml\n'
  ..'/etc/homeproxy/nodes.yaml\n'
  ..'/etc/homeproxy/run\n'
  ..'/etc/homeproxy/previous.yaml\n'
  ..'/etc/init.d/homehub\n'
  ..'/etc/init.d/homeusb\n'
  ..'/etc/hotplug.d/block/92-homeusb\n'
  ..'/etc/hotplug.d/iface/92-homeusb\n'
  ..'/etc/hotplug.d/net/92-homeusb\n'
  ..'/usr/libexec/rpcd/cudyhub\n'
  ..'/usr/share/rpcd/acl.d/cudyhub.json\n'
  ..'/usr/share/luci/menu.d/cudyhub.json\n'
  ..'/www/luci-static/resources/view/cudyhub.js\n'
  ..'/etc/crontabs/root\n'
  ..'/etc/sysupgrade.conf\n'
 write(f,(s:gsub('%s+$',''))..add)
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

local function state()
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
 local staticInfo={available=staticCfg~=nil,name=STATIC_NODE,label=STATIC_LABEL}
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
 local t=num('/sys/class/thermal/thermal_zone0/temp')
 local mem=read('/proc/meminfo')
 local total=tonumber(mem:match('MemTotal:%s+(%d+)')) or 1
 local free=tonumber(mem:match('MemAvailable:%s+(%d+)')) or 0
 local hits=0
 for _,r in ipairs(api('/rules').rules or {}) do if r.proxy=='REJECT' and r.extra then hits=hits+(r.extra.hitCount or 0) end end
 local pauseUntil=tonumber(prefs.adsPauseUntil) or 0
 local now=os.time()
 local adsPaused=pauseUntil>now
 local lastBackup=tonumber(read(tmp..'last-backup')) or 0
 return {
  usb=usb,ap0=run('uci -q get wireless.default_radio0.ssid'),ap1=run('uci -q get wireless.default_radio1.ssid'),
  schedule=read(dir..'reboot-time'),hits=hits,online=online,wan=w.up or false,relay=r.up or false,ssid=wifi,active=read(dir..'active'),
  profiles=profiles,ip=((a['ipv4-address'] or {})[1] or {}).address,temp=math.floor(t/100)/10,fan=num('/sys/class/thermal/cooling_device0/cur_state'),
  uptime=math.floor(tonumber(read('/proc/uptime'):match('^[%d.]+')) or 0),memory=math.floor((total-free)*100/total),
  free=tonumber(run("df -k /overlay | tail -1 | awk '{print $4}'")) or 0,rx=num(counters..'rx_bytes'),tx=num(counters..'tx_bytes'),
  clients=clients,nodes=nodes,selected=p.now,auto=u.now,countries=country_list(n.proxies),countryAuto=prefs.countryAuto or '',countryNow=ca.now or '',
  stable=stableState,static=staticInfo,aiNode=(stableState.openai and stableState.openai.node) or '',aiNow=(stableState.openai and stableState.openai.now) or '',aiFallback='Auto',
  info=n.subscriptionInfo or n.subscriptioninfo,rules=rules,customRules=normalize_rules(prefs.rules),
  ads=prefs.ads~=false,adsForeign=prefs.adsForeign~=false,adsBypass=normalize_bypass(prefs.adsBypass),
  adsPaused=adsPaused,adsPauseUntil=pauseUntil,adsPauseRemaining=math.max(0,pauseUntil-now),
  mode=prefs.mode or 'rule',white=prefs.white or '',black=prefs.black or '',direct=prefs.direct or '',
  tailscale=tailscale_state(),job=read(tmp..'job'),boost=read(tmp..'boost')~='',fanAuto=true,
  maintenance=tonumber(read(tmp..'maintenance-last')) or 0,
  backup={last=lastBackup,path=read(tmp..'last-backup-path') or '',enabled=read(dir..'usb-backup-disabled')==''},
  diagnosis=parse(read(tmp..'diag.json'))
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
local function relay(v)
 if num(tmp..'changing')>os.time() then return err('请等待本次切换完成') end
 if run("uci changes | cut -d. -f1 | grep -E '^(network|wireless|firewall)$'")~='' then return err('请先处理高级设置中的待保存更改') end
 write(tmp..'changing',tostring(os.time()+50));local h=io.open(tmp..'link.json','w');assert(h);h:write(j.stringify(v or {}));h:close()
 write(tmp..'job','正在切换网络，约需半分钟')
 later('/usr/libexec/rpcd/cudyhub switch')
 return {ok=true}
end
local function switch()
 local v=parse(read(tmp..'link.json'))
 os.remove(tmp..'link.json')
 os.remove(tmp..'temp.json')
 if not v.ssid then stage(nil);write(tmp..'job','已关闭中继，请接入 WAN 网线');return end
 local good=pcall(stage,v)
 if good then
  for i=1,22 do ok('sleep 1');if iface('office_tmp').up and i>=6 then break end end
 end
 local up=good and iface('office_tmp').up
 for _,n in ipairs({'network.office_tmp','wireless.office_tmp','firewall.@zone[1].network','wireless.radio0.channel','wireless.radio1.channel'}) do ok('uci -q revert '..q(n)) end
 ok('chmod 600 /var/run/wpa-supplicant-*-sta*.conf')
 if up then
  write(tmp..'temp.json',j.stringify({ssid=v.ssid}))
  if v.remember then
   local id=v.id or tostring(os.time());v.id=id;saved[id]=v
   write(dir..'profiles',j.stringify(saved));write(dir..'active',id)
  end
  write(tmp..'job','无线中继已连接')
 else
  stage(nil);write(tmp..'job','未能连接，已恢复有线模式。请检查密码和信号')
 end
end
local function rebuild(b,p,names,select)
 local rules={}
 local function add(x)rules[#rules+1]=x end
 p.rules=normalize_rules(p.rules)
 p.adsBypass=normalize_bypass(p.adsBypass)
 p.adsPauseUntil=tonumber(p.adsPauseUntil) or 0
 if names==nil then names=provider_names() end
 local stable=normalize_stable(p,names)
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
  if not s:match('^192%.168%.88%.%d+$') or tonumber(s:match('%d+$'))>254 then return err('请输入当前局域网内的设备 IP') end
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
 if p.mode~='all' then
  add('RULE-SET,cn-sites,DIRECT')
  if p.mode~='direct' then add('RULE-SET,non-cn,Pick') end
  add('RULE-SET,cn-ip,DIRECT')
 end
 if p.mode~='direct' then add('AND,((NETWORK,UDP),(DST-PORT,443)),REJECT') end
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
 local autoGroup={name='Auto',type='url-test',use={'provider'},url=autoTemplate.url or 'https://www.gstatic.com/generate_204',interval=600,tolerance=50,lazy=true}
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
  groups[#groups+1]={name=STATIC_RELAY,type='url-test',use={'provider'},filter='洛杉矶',url=autoGroup.url,interval=autoGroup.interval,tolerance=autoGroup.tolerance,lazy=true}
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
 write(core..'candidate.yaml',s)
 if not ok('mihomo -t -d /etc/homeproxy -f /etc/homeproxy/candidate.yaml') then os.remove(core..'candidate.yaml');return err('配置检查失败，保留原设置') end
 write(dir..'last-good',read(core..'config.yaml'))
 assert(os.rename(core..'candidate.yaml',core..'config.yaml'))
 write(dir..'prefs',j.stringify(p))
 later('/etc/init.d/homeproxy restart')
 if select then
  local payload=q(j.stringify({name=select}))
  later('sleep 3; curl -fsS --max-time 3 --unix-socket /var/run/homehub/api.sock -X PUT -H "Content-Type: application/json" -d '..payload..' http://localhost/proxies/Pick')
 end
 return {ok=true}
end
local function subscribe(url)
 if not valid(url,2048) or not url:match('^https://[%w%.%-]+[:/%?]') or url:find('[%s"\\]') then return err('请使用 HTTPS 订阅链接') end
 if read(tmp..'pending')~='' then return err('另一份订阅正在校验') end
 write(tmp..'pending',url);write(tmp..'job','正在校验订阅')
 later('/usr/libexec/rpcd/cudyhub import')
 return {ok=true}
end
local function import()
 local url=read(tmp..'pending')
 if url=='' then return end
 local b=parse(read(dir..'base.json'))
 local provider=b['proxy-providers'].provider
 local orig=provider.url
 local target='nodes-'..os.time()..'.yaml'
 local test=tmp..'validation/'
 ok('mkdir -p '..test)
 write(tmp..'fetch','url = "'..url..'"\n')
 local good=ok('curl -gfsS --proto =https --max-time 25 --max-filesize 2097152 -A Clash.Meta -K '..tmp..'fetch -o '..test..'nodes.yaml')
 os.remove(tmp..'fetch')
 if not good or not read(test..'nodes.yaml'):match('proxies%s*:') then return false end
 local pc={port=0,mode='rule',['log-level']='silent',['external-controller-unix']=test..'verify.sock',['proxy-providers']={source={type='file',path='./nodes.yaml',['exclude-type']=provider['exclude-type'],['exclude-filter']=provider['exclude-filter'],override=provider.override}},['proxy-groups']={{type='select',name='check',use={'source'}}},rules={'MATCH,check'}}
 write(test..'config.yaml',(j.stringify(pc):gsub('\\/','/')))
 ok('mihomo -d '..test..' </dev/null 9>&- >/dev/null 2>&1 & echo $! >'..test..'pid; sleep 2')
 local obj=parse(run('curl -fsS --max-time 2 --unix-socket '..test..'verify.sock http://localhost/providers/proxies/source'))
 local pid=tonumber(read(test..'pid'))
 if pid and read('/proc/'..pid..'/cmdline'):find(test,1,true) then ok('kill '..pid) end
 if not obj.proxies or not obj.proxies[1] then return false end
 provider.url=url;provider.path='./'..target
 write(core..target,read(test..'nodes.yaml'))
 local result=rebuild(b,prefs,obj.proxies)
 if result.ok then
  write(dir..'base.json',j.stringify(b))
  return true
 end
 os.remove(core..target);return false
end

local function wifi(a)
 local x=parse(a.extra)
 if not valid(x.n0,32) or not valid(x.n1,32) then return err('无线名称需占用 1 至 32 个字节') end
 if x.key~='' and (not valid(x.key,63) or #x.key<8 or x.key:find('[^ -~]')) then return err('密码须为 8 至 63 位可打印英文字符') end
 if run('uci changes wireless')~='' or num(tmp..'changing')>os.time() then return err('无线设置正在变更，请稍后重试') end
 local u=require'uci'.cursor()
 if u:get('wireless','office_tmp') then return err('请先结束临时切换') end
 for i=0,1 do
  local s='default_radio'..i
  assert(u:set('wireless',s,'ssid',x['n'..i]))
  if x.key~='' then assert(u:set('wireless',s,'key',x.key)) end
 end
 assert(u:commit('wireless'))
 local active=saved[read(dir..'active')]
 if active then return relay(active) end
 os.remove(tmp..'temp.json')
 later('ubus call network reload; wifi reload')
 return {ok=true}
end
local function schedule(v)
 if v~='off' and not (v:match('^%d%d:%d%d$') and tonumber(v:sub(1,2))<24 and tonumber(v:sub(4,5))<60) then return err('请选择有效时间') end
 local f='/etc/crontabs/root'
 local lines={}
 for line in read(f):gmatch('[^\n]+') do if not line:match('# homehub%-reboot$') then lines[#lines+1]=line end end
 if v~='off' then lines[#lines+1]=v:sub(4,5)..' '..v:sub(1,2)..' * * * /sbin/reboot # homehub-reboot' end
 write(f,table.concat(lines,'\n')..'\n')
 write(dir..'reboot-time',v)
 ok('/etc/init.d/cron restart')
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
   write(core..'config.yaml',lg)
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
 if repair and not ok('/etc/init.d/cron running') then
  ok('/etc/init.d/cron start');note_repair('已启动后台维护')
 end
 local pnow=parse(read(dir..'prefs'))
 local pu=tonumber(pnow.adsPauseUntil) or 0
 if repair and pu>0 and pu<=os.time() then
  pnow.adsPauseUntil=0
  local r=rebuild(parse(read(dir..'base.json')),pnow)
  if r.ok then prefs=pnow;note_repair('已恢复广告过滤');ok('sleep 4') end
 end
 local needAds=(pnow.ads~=false or pnow.adsForeign~=false) and not ((tonumber(pnow.adsPauseUntil) or 0)>os.time())
 if repair and needAds then
  local cfg=read(core..'config.yaml')
  if not cfg:find('RULE-SET,ads',1,true) then
   local r=rebuild(parse(read(dir..'base.json')),pnow)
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
 local netdetail=s.online and ('已联网，当前出口 '..((s.ip and s.ip~='') and s.ip or '未知')) or (default~='' and '上游已连接，代理链路待恢复' or '没有可用的默认路由')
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
 local temp=tonumber(s.temp) or 0
 local tst='ok'
 local tdet='CPU '..string.format('%.1f',temp)..'°C，风扇 '..tostring(s.fan or 0)..'/4 档'
 if temp>=80 then tst='err';tdet=tdet..'，温度过高'
 elseif temp>=70 then tst='warn';tdet=tdet..'，温度偏高' end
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
  out.error='未配置固定 ISP 节点'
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
 local ip=lan_ip(type(opt.ip)=='string' and opt.ip or '')
 if not ip then return err('只能固定当前局域网设备的有效 IP') end
 local last=tonumber(ip:match('%.(%d+)$'))
 if not last or last<100 or last>249 or ip=='192.168.88.1' then return err('只能固定 DHCP 地址池内的 IP') end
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

local function change(a)
 local k=a.op;local v=a.value or ''
 if k:match('^usb') then return usb_change(k,v)
 elseif k=='wifi' then return wifi(a)
 elseif k=='schedule' then return schedule(v)
 elseif k=='subscription' then return subscribe(v)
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
  return rebuild(parse(read(dir..'base.json')),p,names,'CountryAuto')
 elseif k=='speed' then
  later('curl -fsS --max-time 45 --unix-socket /var/run/homehub/api.sock http://localhost/providers/proxies/provider/healthcheck')
  if static_cfg() then later('lua /etc/homehub/manager.lua probe-static') end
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
  return rebuild(parse(read(dir..'base.json')),p)
 elseif k=='adsResume' then
  local p=prefs
  p.adsPauseUntil=0
  return rebuild(parse(read(dir..'base.json')),p)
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
  return rebuild(parse(read(dir..'base.json')),p,names)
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
  return rebuild(parse(read(dir..'base.json')),p,names)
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
  return rebuild(parse(read(dir..'base.json')),n)
 elseif k=='boost' then
  if read(tmp..'boost')~='' then return err('风扇已经在加速') end
  write(tmp..'boost','1'); later('/etc/homehub/fan')
 elseif k=='tailscale' then
  if v=='up' then
   write(tmp..'job','正在启用 Tailscale')
   later('/etc/homehub/tailscale-ctl up')
   return {ok=true}
  elseif v=='down' then
   later('/etc/homehub/tailscale-ctl down')
   return {ok=true}
  end
  return err('未识别的 Tailscale 操作')
 elseif k=='wired' then
  os.remove(dir..'active');return relay(nil)
 elseif k=='saved' and saved[v] then
  return relay(saved[v])
 elseif k=='forget' and saved[v] then
  saved[v]=nil;write(dir..'profiles',j.stringify(saved))
  if read(dir..'active')==v then os.remove(dir..'active');return relay(nil) end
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
  if not x.remember then os.remove(dir..'active') end
  return relay(x)
 else return err('未识别的操作') end
 return {ok=true}
end
if arg[1]=='list' then print('{"status":{},"scan":{},"change":{"op":"str","value":"str","extra":"str"}}');return end
if arg[1]=='import' then
 local good,res=pcall(import)
 os.remove(tmp..'pending');os.remove(tmp..'fetch');os.remove(tmp..'validation/nodes.yaml')
 write(tmp..'job',good and res and '新订阅已启用' or '订阅校验失败，继续使用原订阅')
 return
end
if arg[1]=='boot' then local v=saved[read(dir..'active')];if v then relay(v) end;return end
if arg[1]=='switch' then local ok=pcall(switch);os.remove(tmp..'changing');if not ok then write(tmp..'job','切换未完成，请重试') end;return end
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
