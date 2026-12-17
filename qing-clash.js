/*
 * qing-clash.js — 个人练手自用 Clash/Mihomo 分流脚本（全配置版）
 * 声明：本脚本为个人纯练手、纯自用，不作商业用途；菜鸟根据 AI 制作，可能有错误，欢迎提出错误；如有侵权，请联系说明，立即删除。
 * 订阅只取节点 + 解析节点的机场专用 DNS 并继承；全局 / TUN / Sniffer / DNS / 策略组 / 规则全部由脚本写全，不依赖订阅。
 * dns：fake-ip + 单一国内 DoH（不做分流，MATCH/代理域名由节点解析）；自动读取并保留机场专用节点解析 DNS；IPv6 关闭。
 * 策略组：🤖 AI / 📺 美区媒体 / 🎵 Spotify（默认直连，可切美国）/ 🇸🇬🇯🇵 新日常用 / 🔘 PROXY-Gate + 各地区 Auto 测速组。
 * 规则集：去广告/直连用自有集 + 国内域名 / Meta 域名补充集；其余用公开的各 App 规则集链接。
 * 节点获取 config.proxies + proxy-providers（use/filter 引用，override 强制 ipv4）。
 */

function main(config) {
  // ============================================================
  // 节点读取与过滤（固定读取 config.proxies）
  // ============================================================
  const proxies = Array.isArray(config && config.proxies) ? config.proxies : [];

  // 脚本层把所有订阅节点的 ip-version 写死 ipv4 并删 ipv6 字段（全局 IPv6 已关闭）
  // 适用于任何订阅 config.proxies 里的全部节点对象（不限类型）；字符串/非对象条目跳过
  // proxy-providers 里的节点由内核自行拉取，下方用 provider override 同样强制 ip-version=ipv4
  const stripIpVersion = list => {
    if (!Array.isArray(list)) return;
    list.forEach(p => {
      if (p && typeof p === "object") { p["ip-version"] = "ipv4"; delete p.ipv6; }
    });
  };
  stripIpVersion(proxies);

  const allNames = proxies
    .map(p => (typeof p === "string" ? p : p && p.name))
    .filter(n => typeof n === "string" && n);

  // 排除机场的流量 / 到期 / 公告等信息节点
  const excluded =
    /套餐|剩余流量|流量剩余|流量用量|已用流量|总流量|流量重置|到期|过期|有效期|剩余时间|官网|续费|公告|通知|客服|工单|邀请链接|使用说明/;

  const usable = [...new Set(allNames.filter(n => !excluded.test(n)))];

  // 重建纯净基础配置，不整包继承订阅的脏字段；订阅只取节点 + 机场专用 DNS
  const fixed = { proxies };
  const rawProviders = (config && config["proxy-providers"] && typeof config["proxy-providers"] === "object")
    ? config["proxy-providers"] : {};
  const providerNames = Object.keys(rawProviders);
  const excludePattern = "套餐|剩余流量|流量剩余|流量用量|已用流量|总流量|流量重置|到期|过期|有效期|剩余时间|官网|续费|公告|通知|客服|工单|邀请链接|使用说明";
  if (providerNames.length) {
    fixed["proxy-providers"] = {};
    providerNames.forEach(k => {
      const pr = rawProviders[k];
      if (pr && typeof pr === "object")
        fixed["proxy-providers"][k] = Object.assign({}, pr, {
          override: Object.assign({}, pr.override, { "ip-version": "ipv4" })
        });
    });
  }

  // ============================================================
  // 图标 / 测速地址
  // ============================================================
  const Q = f => "https://fastly.jsdelivr.net/gh/Koolson/Qure/IconSet/Color/" + f;
  const QR = f => "https://raw.githubusercontent.com/Koolson/Qure/master/IconSet/Color/" + f;
  const ICON2 = f => "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/png/" + f;

  const TEST_URL = "https://www.gstatic.com/generate_204";

  // ============================================================
  // 地区 Auto 组
  // [代码, 国旗, 名称关键词]
  // 两位代码区分大小写且两侧不能是字母
  // HK-01、[SG]、SG01 可匹配；"in"/"no" 不会误匹配
  // ============================================================
  const regions = [
    ["SG", "🇸🇬", "Singapore|新加坡|狮城"],
    ["HK", "🇭🇰", "Hong[ _-]?Kong|香港"],
    ["MO", "🇲🇴", "Macau|Macao|澳门|澳門"],
    ["JP", "🇯🇵", "Japan|Tokyo|Osaka|日本|东京|大阪"],
    ["TW", "🇹🇼", "Taiwan|Taibei|Taipei|台湾|臺灣|台北|高雄"],
    ["US", "🇺🇸", "USA|United[ _-]?States|美国|美國"],
    ["UK", "🇬🇧", "United[ _-]?Kingdom|Britain|England|英国|英國|伦敦"],
    ["DE", "🇩🇪", "Germany|Deutschland|德国|德國|法兰克福"],
    ["FR", "🇫🇷", "France|法国|法國|巴黎"],
    ["RU", "🇷🇺", "Russia|Russian[ _-]?Federation|俄罗斯|俄羅斯|莫斯科|伯力"],
    ["CA", "🇨🇦", "Canada|加拿大"],
    ["AU", "🇦🇺", "Australia|澳大利亚|澳洲|澳大利亞"],
    ["KR", "🇰🇷", "Korea|South[ _-]?Korea|韩国|韓國|首尔|首爾"],
    ["IT", "🇮🇹", "Italy|Italian|意大利|義大利|米兰|米蘭|罗马|羅馬"],
    ["ES", "🇪🇸", "Spain|Spanish|西班牙|马德里|馬德里"],
    ["NL", "🇳🇱", "Netherlands|Dutch|荷兰|荷蘭|阿姆斯特丹"],
    ["FI", "🇫🇮", "Finland|Finnish|芬兰|芬蘭|赫尔辛基|赫爾辛基"],
    ["NO", "🇳🇴", "Norway|Norwegian|挪威|奥斯陆|奧斯陸"],
    ["SE", "🇸🇪", "Sweden|Swedish|瑞典|斯德哥尔摩|斯德哥爾摩"],
    ["CH", "🇨🇭", "Switzerland|Swiss|瑞士|苏黎世|蘇黎世|日内瓦|日內瓦"],
    ["PL", "🇵🇱", "Poland|Polish|波兰|波蘭|华沙|華沙"],
    ["IN", "🇮🇳", "India|Indian|印度"],
    ["PH", "🇵🇭", "Philippines|Filipino|菲律宾|菲律賓|马尼拉|馬尼拉"],
    ["VN", "🇻🇳", "Vietnam|Vietnamese|越南|河内|河內|胡志明"],
    ["MY", "🇲🇾", "Malaysia|Malaysian|马来西亚|馬來西亞|吉隆坡"]
  ];

  const autos = [];
  const confirmedAutos = new Set(); // 内联节点里确实匹配到的地区组（provider 里的节点名脚本看不到，不算确认）
  const regionGroups = [];

  regions.forEach(([code, flag, names]) => {
    const codeRe = new RegExp("(?:^|[^A-Za-z])" + code + "(?:[^A-Za-z]|$)");
    const nameRe = new RegExp(names + "|" + flag, "i");

    const matched = usable.filter(n => (codeRe.test(n) || nameRe.test(n)) && !(code === "CA" && /US[-_ ]CA/i.test(n)));
    if (!matched.length && !providerNames.length) return;

    const name = flag + " " + code + "-Auto";
    autos.push(name);
    if (matched.length) confirmedAutos.add(name);

    // empty-fallback REJECT：组里一个节点都没有时拒绝连接，绝不默认 COMPATIBLE（等同直连）悄悄漏出去
    const group = { name, type: "url-test", icon: QR("Auto.png"), url: TEST_URL, interval: 900, tolerance: 50, lazy: true, "empty-fallback": "REJECT" };
    if (matched.length) group.proxies = matched;
    if (providerNames.length) {
      group.use = providerNames;
      group.filter = `(?:^|[^A-Za-z])${code}(?:[^A-Za-z]|$)|(?i:${names}|${flag})`;
      group["exclude-filter"] = excludePattern;
    }
    regionGroups.push(group);
  });

  // Fallback / Auto 引用的节点池：优先地区 Auto，其次全部节点
  const pool = autos.length ? autos : usable.length ? usable : ["DIRECT"];

  // ============================================================
  // 策略组（精简版）
  // 🤖 AI            : AI 类服务（SG / JP / US 测速组，可手选）
  // 📺 美区媒体      : 海外媒体，仅美国节点
  // 🇸🇬🇯🇵 新日常用  : Telegram / Google / YouTube / TikTok 等常用服务
  // 🔘 PROXY-Gate    : 其余代理流量（最快节点 + 各地区测速组）
  // ⚡ 最快节点      : 全部可用节点自动测速
  // ============================================================
  const AI = "🤖 AI";
  const US = "📺 美区媒体";
  const FAST = "⚡ 最快节点";
  const SJ = "🇸🇬🇯🇵 新日常用";
  const PG = "🔘 PROXY-Gate";
  const SP = "🎵 Spotify";

  const findAuto = k => autos.find(n => n.indexOf(k) >= 0);
  const sgAuto = findAuto("SG-Auto");
  const jpAuto = findAuto("JP-Auto");
  const usAuto = findAuto("US-Auto");

  // 美国节点：复用 US 地区组匹配到的节点，口径一致
  const usGroup = regionGroups.find(g => g.name.indexOf("US-Auto") >= 0);
  const usNodes = usGroup && Array.isArray(usGroup.proxies) ? usGroup.proxies.slice() : [];
  const dedupe = a => [...new Set(a.filter(Boolean))];
  const aiT = [sgAuto, jpAuto, usAuto].filter(Boolean);
  const sjT = [sgAuto, jpAuto].filter(Boolean);
  // 地区组只有内联节点确认存在时才排默认第一位；provider-only 时脚本看不到节点名，
  // 该地区可能根本没节点，默认先走 PG（最快节点），地区组留作手选，避免默认选中空组
  const aiOrder = aiT.some(n => confirmedAutos.has(n)) ? dedupe([...aiT, PG, "DIRECT"]) : dedupe([PG, ...aiT, FAST, "DIRECT"]);
  const sjOrder = sjT.some(n => confirmedAutos.has(n)) ? dedupe([...sjT, PG, "DIRECT"]) : dedupe([PG, ...sjT, FAST, "DIRECT"]);
  const usOrder = usAuto && confirmedAutos.has(usAuto)
    ? dedupe([usAuto, ...usNodes, PG, "DIRECT"])
    : dedupe([PG, ...(usAuto ? [usAuto] : []), ...usNodes, ...(providerNames.length ? [] : pool), "DIRECT"]);

  const groups = [
    {
      name: AI,
      type: "select",
      icon: ICON2("anthropic.png"),
      proxies: aiT.length ? aiOrder : dedupe([PG, FAST, ...pool, "DIRECT"])
    },

    {
      name: US,
      type: "select",
      icon: Q("United_States.png"),
      proxies: usOrder
    },

    {
      name: SP,
      type: "select",
      icon: Q("Spotify.png"),
      proxies: dedupe(["DIRECT", usAuto, ...usNodes])
    },

    {
      name: SJ,
      type: "select",
      icon: Q("Singapore.png"),
      proxies: sjT.length ? sjOrder : dedupe([PG, FAST, ...pool, "DIRECT"])
    },

    {
      name: PG,
      type: "select",
      icon: Q("Proxy.png"),
      proxies: dedupe([FAST, ...pool, "DIRECT"])
    },

    {
      name: FAST,
      type: "url-test",
      icon: QR("Auto.png"),
      ...(usable.length ? { proxies: usable.slice() } : {}),
      ...(providerNames.length ? { use: providerNames, "exclude-filter": excludePattern } : {}),
      ...(!usable.length && !providerNames.length ? { proxies: ["DIRECT"] } : {}),
      url: TEST_URL,
      interval: 600,
      tolerance: 50,
      lazy: true,
      "empty-fallback": "REJECT"
    },

    ...regionGroups
  ];

  // ============================================================
  // DNS 配置（从订阅获取节点解析 DNS，不做分流）
  // 思路：fake-ip + 单一国内 DoH + 订阅机场专用 DNS + 关闭 IPv6
  //   直连域名（fake-ip-filter）-> 拿真实 IP，用国内 DoH 解析
  //   代理 / MATCH 域名         -> 拿 fake-ip，由代理节点远端解析 DNS
  //   节点服务器域名             -> 优先用订阅里的机场专用 DNS / policy，没有则回落国内 DoH
  // ============================================================
  const DNS_MODE = "auto";              // "auto" 自动识别机场 DNS | "sub" 保留订阅 dns（仅强制关 IPv6）| "custom" 节点解析也用国内 DoH
  const AIRPORT_DNS = [];               // 手动指定机场节点解析 DNS（优先于自动识别），例如 ["tcp://1.2.3.4"]
  const IPV6 = false;                   // 全局 IPv6 开关

  const CN_DOH = ["https://dns.alidns.com/dns-query", "https://doh.pub/dns-query"];
  const CN_BOOT = ["223.5.5.5", "119.29.29.29"];
  // 必须是 domain 类型规则集，且与下方 rules 里 DIRECT 的域名集一致、已存在于 rule-providers
  const CN_DOMAIN_SETS = ["Qing_Direct", "Apple_Domain", "iCloud"];

  fixed.ipv6 = IPV6;

  if (DNS_MODE !== "sub") {
    const oldDns = Object.assign({}, (config && config.dns) || {});
    const oldPolicy = oldDns["proxy-server-nameserver-policy"];
    const oldNameserverPolicy = oldDns["nameserver-policy"];
    const oldFilterMode = String(oldDns["fake-ip-filter-mode"] || "blacklist").toLowerCase();

    // 清理订阅里可能引入 DNS 分流或回退的旧参数（机场 policy 稍后单独处理保留）
    [
      "fallback", "fallback-filter", "nameserver-policy", "proxy-server-nameserver-policy",
      "direct-nameserver", "direct-nameserver-follow-policy", "fake-ip-filter-mode", "fake-ip-range6"
    ].forEach(k => delete oldDns[k]);

    // DNS 列表兼容：数组或单个字符串，去空格、去重
    const asList = v => {
      const list = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
      return [...new Set(list.filter(x => typeof x === "string").map(x => x.trim()).filter(Boolean))];
    };
    const merge = (...lists) => [...new Set([].concat(...lists))];

    // 订阅 DNS 里 "#策略组名" 若指向已被本脚本重建掉的组，则只去掉该组名并保留其余 & 参数
    const newGroupNames = new Set(groups.map(g => g.name));
    const oldGroupNames = new Set(
      (Array.isArray(config && config["proxy-groups"]) ? config["proxy-groups"] : [])
        .map(g => g && g.name).filter(Boolean)
    );
    const cleanDns = s => {
      const i = s.indexOf("#");
      if (i < 0) return s;
      const parts = s.slice(i + 1).split("&").filter(Boolean);
      if (parts.length && oldGroupNames.has(parts[0]) && !newGroupNames.has(parts[0])) {
        const rest = parts.slice(1);
        return rest.length ? s.slice(0, i) + "#" + rest.join("&") : s.slice(0, i);
      }
      return s;
    };

    // 常见公共 DNS（不当作机场专用 DNS）
    const publicDns =
      /alidns|doh\.pub|dnspod|cloudflare|dns\.google|quad9|opendns|(^|[/@:])(1\.1\.1\.1|1\.0\.0\.1|8\.8\.8\.8|8\.8\.4\.4|9\.9\.9\.9|149\.112\.112\.112|223\.5\.5\.5|223\.6\.6\.6|119\.29\.29\.29|114\.114\.114\.114|180\.76\.76\.76|208\.67\.222\.222|208\.67\.220\.220|1\.12\.12\.12|120\.53\.53\.53)([/:#]|$)/i;

    // 机场 DNS 读取顺序（auto 模式；手动 AIRPORT_DNS 最高优先，custom 模式跳过自动识别）：
    // 1) 手动 AIRPORT_DNS
    // 2) 订阅 proxy-server-nameserver（过滤公共 DNS）
    // 3) proxy-providers 里的 dns 提示字段
    // 4) dns.nameserver 里混入的机场专用 DNS（带 # 片段，或非公共 https/tls/quic 主机；纯 IP 不算）
    // 5) 都没有 → 国内 DoH
    let airport = asList(AIRPORT_DNS);
    if (!airport.length && DNS_MODE !== "custom") {
      airport = asList(oldDns["proxy-server-nameserver"])
        .filter(x => x.toLowerCase() !== "system" && !publicDns.test(x));

      const providers =
        config && config["proxy-providers"] && typeof config["proxy-providers"] === "object"
          ? config["proxy-providers"] : {};
      Object.values(providers).forEach(provider => {
        if (!provider || typeof provider !== "object") return;
        [provider["proxy-server-nameserver"],
         provider.dns && provider.dns["proxy-server-nameserver"]
        ].forEach(hint => {
          asList(hint).forEach(entry => {
            if (entry.toLowerCase() !== "system" && !airport.includes(entry)) {
              airport.push(entry);
            }
          });
        });
      });

      if (!airport.length) {
        airport = asList(oldDns.nameserver).filter(x =>
          x.toLowerCase() !== "system" &&
          !publicDns.test(x) &&
          (x.includes("#") || /^(?:https|tls|quic):\/\//i.test(x))
        );
      }
    }
    airport = merge(airport.map(cleanDns));

    // 机场节点域名专用 policy：原样保留订阅里的，并补两处识别（auto 模式）：
    // - nameserver-policy 里与节点 server 域名匹配的条目（兼容逗号分隔及 domain:/full:/./+./*. 前缀）
    // - proxy-providers 里的 policy 提示
    let airportPolicy = null;
    if (DNS_MODE === "auto") {
      const p = {};
      const addPolicy = src => {
        if (!src || typeof src !== "object") return;
        Object.keys(src).forEach(k => {
          const l = asList(src[k]).map(cleanDns);
          if (l.length && !(k in p)) p[k] = l;
        });
      };
      addPolicy(oldPolicy);

      const nodeHosts = proxies
        .map(x => (x && typeof x.server === "string" ? x.server.toLowerCase() : null))
        .filter(h => h && /[a-z]/i.test(h));
      if (oldNameserverPolicy && typeof oldNameserverPolicy === "object") {
        const matched = {};
        Object.keys(oldNameserverPolicy).forEach(k => {
          const subKeys = k.split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
          const isMatch = subKeys.some(raw => {
            if (raw.startsWith("rule-set:") || raw.startsWith("geosite:")) return false;
            const key = raw.replace(/^(?:domain:|full:|\+\.|\*\.|\.)/, "");
            return nodeHosts.some(h => h === key || h.endsWith("." + key));
          });
          if (isMatch) matched[k] = oldNameserverPolicy[k];
        });
        addPolicy(matched);
      }

      const providers =
        config && config["proxy-providers"] && typeof config["proxy-providers"] === "object"
          ? config["proxy-providers"] : {};
      Object.values(providers).forEach(provider => {
        if (!provider || typeof provider !== "object") return;
        addPolicy(provider["proxy-server-nameserver-policy"] ||
                  (provider.dns && provider.dns["proxy-server-nameserver-policy"]));
      });

      if (Object.keys(p).length) airportPolicy = p;
    }

    const dns = Object.assign({}, oldDns, {
      enable: true,
      ipv6: IPV6,
      "prefer-h3": false,
      "enhanced-mode": "fake-ip",
      "fake-ip-range": (oldDns["fake-ip-range"] && !String(oldDns["fake-ip-range"]).includes(":"))
        ? oldDns["fake-ip-range"] : "198.18.0.1/16",
      "fake-ip-filter-mode": "blacklist",
      "use-hosts": true,
      // Meta 域名绝不进 fake-ip-filter，保证拿假 IP 交节点解析
      "fake-ip-filter": merge(
        oldFilterMode === "blacklist"
          ? asList(oldDns["fake-ip-filter"]).filter(x =>
              !/(facebook|fbcdn|instagram|whatsapp|threads|messenger|meta\.ai|muse\.ai|metaaivm)/i.test(x))
          : [],
        [
          ...CN_DOMAIN_SETS.map(n => "rule-set:" + n),   // 国内直连域名拿真实 IP
          "geosite:private", "geosite:connectivity-check",
          "localhost", "*.lan", "*.local", "+.lan", "+.local", "+.home.arpa", "+.internal",
          "captive.apple.com", "connectivitycheck.gstatic.com", "www.gstatic.com",
          "msftconnecttest.com", "*.msftconnecttest.com", "*.msftncsi.com", "*.msidentity.com",
          "detectportal.firefox.com", "networkcheck.kde.org",
          "+.push.apple.com",
          "time.*.com", "time.*.gov", "time.*.edu.cn", "ntp.*.com", "+.pool.ntp.org",
          "stun.*", "+.stun.*.*", "+.stun.*.*.*", "+.stun.*.*.*.*", "+.stun.*.*.*.*.*",
          "+.speedtest.net"
        ]
      ),
      // 仅 IP，用于解析 DoH 服务器自身域名
      "default-nameserver": CN_BOOT.slice(),
      // 不做国内外 DNS 分流，统一用国内 DoH
      nameserver: CN_DOH.slice(),
      // 代理节点服务器域名：优先用从订阅识别出的机场专用 DNS，没有则回落国内 DoH
      "proxy-server-nameserver": airport.length ? airport : CN_DOH.slice(),
      "respect-rules": false
    });

    dns["nameserver-policy"] = {
      // 国内 DoH 域名钉 IP 解析，防引导死循环
      "dns.alidns.com": ["223.5.5.5", "223.6.6.6"],
      "doh.pub": ["1.12.12.12", "120.53.53.53"]
    };
    if (airportPolicy) dns["proxy-server-nameserver-policy"] = airportPolicy;

    fixed.dns = dns;
  } else {
    // sub 模式：保留订阅 dns，仅强制关 IPv6
    fixed.dns = Object.assign({}, (config && config.dns) || {}, { ipv6: IPV6 });
  }


  // ============================================================
  // 全局 / TUN / Sniffer 写全（不依赖订阅；IPv6 写死关闭）
  // 订阅只取两样：节点 + 解析节点的机场专用 DNS（上面已读入并继承）
  // ============================================================
  fixed["mixed-port"] = 7890;
  fixed["bind-address"] = "*";
  fixed.mode = "rule";
  fixed["log-level"] = "info";
  fixed["allow-lan"] = false;
  fixed["unified-delay"] = true;
  fixed["tcp-concurrent"] = true;
  fixed["find-process-mode"] = "off";
  fixed["global-client-fingerprint"] = "chrome";
  fixed["keep-alive-idle"] = 600;
  fixed["keep-alive-interval"] = 30;
  fixed.profile = Object.assign({}, fixed.profile || {}, {
    "store-selected": true,
    "store-fake-ip": true
  });

  fixed.tun = {
    enable: true,
    stack: "mixed",
    "auto-route": true,
    "auto-detect-interface": true,
    "dns-hijack": ["any:53", "tcp://any:53"],
    "strict-route": true
    // 不写 inet6-address：TUN 不接管 IPv6
  };

  fixed.sniffer = {
    enable: true,
    "force-dns-mapping": true,
    "parse-pure-ip": true,
    "override-destination": true,
    sniff: {
      TLS: { ports: [443, 8443] },
      HTTP: { ports: [80, "8080-8880"], "override-destination": true },
      QUIC: { ports: [443, 8443] }
    },
    "skip-domain": ["+.push.apple.com", "dlg.io.mi.com", "+.oray.com", "+.sunlogin.net"]
  };

  fixed["proxy-groups"] = groups;

  // ============================================================
  // Rules
  // ============================================================
  const cidrs = (g, data) =>
    data.split(/\s+/).filter(Boolean).map(c =>
      (c.indexOf(":") >= 0 ? "IP-CIDR6," : "IP-CIDR,") + c + "," + g + ",no-resolve"
    );

  // ============================================================
  // 去广告 / 隐私拦截（Qing 自有集）
  // ============================================================
  const AD_RULES = [
    // 广告 / 隐私规则集误拦截例外：必须放在拦截规则之前
    "DOMAIN,hatch.metaaivm.com," + SJ,
    "DOMAIN-SUFFIX,ilce.alicdn.com,DIRECT",
    "DOMAIN-SUFFIX,doubao.com,DIRECT",
    "DOMAIN-SUFFIX,geminiweb-pa.clients6.google.com," + AI,
    "DOMAIN,humb.apple.com,DIRECT",

    // Qing 自有去广告 + 劫持集
    "RULE-SET,Qing_Reject,REJECT,no-resolve",
    "RULE-SET,Qing_Hijacking,REJECT,no-resolve"
  ];

  const MR = "https://magicrule.pages.dev/data/_shared/artifacts/";
  const rp = (behavior, format, url) => ({
    type: "http",
    behavior,
    format,
    interval: 86400,
    url
  });

  const AD_PROVIDERS = {
    "Qing_Reject": rp("classical", "yaml", "https://gist.githubusercontent.com/liucainiao/0f89d253b2d8c1ea2f160c4bb41f873d/raw/reject-clash.yaml"),
    "Qing_Hijacking": rp("classical", "text", "https://gist.githubusercontent.com/liucainiao/0f89d253b2d8c1ea2f160c4bb41f873d/raw/hijacking.list")
  };

  // ============================================================
  // 苹果直连模块（Apple Push / iCloud / Apple，全部 DIRECT）
  // ============================================================
  const APPLE_PUSH_RULES = [
    "DOMAIN-SUFFIX,push.apple.com,DIRECT",
    "IP-CIDR,17.249.0.0/16,DIRECT,no-resolve",
    "IP-CIDR,17.252.0.0/16,DIRECT,no-resolve",
    "IP-CIDR,17.57.144.0/22,DIRECT,no-resolve",
    "IP-CIDR,17.188.128.0/18,DIRECT,no-resolve",
    "IP-CIDR,17.188.20.0/23,DIRECT,no-resolve",
    "DOMAIN-SUFFIX,push-apple.com.akadns.net,DIRECT",
    "DOMAIN-KEYWORD,apple.com.edgekey.net,DIRECT"
  ];

  const APPLE_RULES = [
    "GEOSITE,apple-cn,DIRECT",
    "DOMAIN,mask.icloud.com,DIRECT",
    "DOMAIN,mask-h2.icloud.com,DIRECT",
    "DOMAIN,mask-api.icloud.com,DIRECT",
    "DOMAIN,probe.icloud.com,DIRECT",
    "DOMAIN,pong.icloud.com,DIRECT",
    "DOMAIN,metrics.icloud.com,DIRECT",
    "DOMAIN-SUFFIX,apple-dns.net,DIRECT",
    "DOMAIN-KEYWORD,icloud.com.akadns.net,DIRECT",
    "RULE-SET,iCloud,DIRECT",
    "RULE-SET,Apple,DIRECT,no-resolve",
    "RULE-SET,Apple_Domain,DIRECT"
  ];

  const APPLE_PROVIDERS = {
    "Apple": rp("classical", "yaml", MR + "Apple_classical-rest_b2adb0dcf08c81dc.yaml"),
    "Apple_Domain": rp("domain", "mrs", MR + "Apple_domain-mrs_7e2479ae82882b86.mrs"),
    "iCloud": rp("domain", "mrs", MR + "iCloud_domain-mrs_e744848b935bbd23.mrs")
  };

  // ============================================================
  // 规则集
  // ============================================================
  const ACLP = "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/06ff293e02565adceef9aa92321efa2603f68f32/Clash/";
  const BM = n => "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/" + n + "/" + n + ".list";
  const txt = url => rp("classical", "text", url);
  const mrs = file => rp("domain", "mrs", MR + file);
  const ips = file => rp("ipcidr", "mrs", MR + file);
  const cls = file => rp("classical", "yaml", MR + file);

  const EXTRA_PROVIDERS = {
    // 本地
    "BM_Lan": txt(BM("Lan")),
    "ACL_LAN": txt(ACLP + "LocalAreaNetwork.list"),
    // 国内（直连）
    "ACL_ChinaMedia": txt(ACLP + "ChinaMedia.list"),
    "ACL_ChinaCompanyIP": txt(ACLP + "ChinaCompanyIp.list"),
    "ACL_ChinaDomain": txt(ACLP + "ChinaDomain.list"),
    "ACL_Download": txt(ACLP + "Download.list"),
    "Qing_Direct": rp("domain", "yaml", "https://gist.githubusercontent.com/liucainiao/39b1cca74e6e8655758e1b2e650f1e2b/raw/direct-clash.yaml"),
    "Qing_Direct_IP": rp("ipcidr", "yaml", "https://gist.githubusercontent.com/liucainiao/39b1cca74e6e8655758e1b2e650f1e2b/raw/direct-clash-ip.yaml"),
    "ChinaMax_Domain": rp("domain", "mrs", "https://raw.githubusercontent.com/kiki-rgb-00/kiki/main/MRS/ChinaMax_Domain.mrs"),
    "ByteDance_CN_Domain": rp("domain", "mrs", "https://raw.githubusercontent.com/kiki-rgb-00/kiki/refs/heads/main/MRS/ByteDance_CN_Domain.mrs"),
    // 国外兜底集
    "Global_Domain": mrs("Global_domain-mrs_11fcf4421fdad82d.mrs"),
    "Global_IP": ips("Global_ipcidr-mrs_a31e98928ea0c21a.mrs"),
    // AI
    "OpenAI_Domain": mrs("OpenAI_domain-mrs_fadf486f6b825017.mrs"),
    "Anthropic": cls("Anthropic_classical-rest_110041703b11ecf4.yaml"),
    "Anthropic_Domain": mrs("Anthropic_domain-mrs_df6512db07edff18.mrs"),
    "Anthropic_IP": ips("Anthropic_ipcidr-mrs_c7d968da97972833.mrs"),
    "Gemini": cls("Gemini_classical_5cce94bda31ad8d5.yaml"),
    "Grok_Domain": mrs("Grok_domain-mrs_38856ec822fbcc6a.mrs"),
    "Copilot_Domain": mrs("Copilot_domain-mrs_5b77563f4d477ade.mrs"),
    "Copilot_IP": ips("Copilot_ipcidr-mrs_8f64d7506c0c44b1.mrs"),
    "ACL_AI": txt(ACLP + "Ruleset/AI.list"),
    // 海外媒体（美区媒体）
    "Netflix": cls("Netflix_classical-rest_0f95e4fd9944542b.yaml"),
    "Netflix_Domain": mrs("Netflix_domain-mrs_e186b4515be192fe.mrs"),
    "Netflix_IP": ips("Netflix_ipcidr-mrs_91e76c41ba675173.mrs"),
    "Disney_Domain": mrs("Disney_domain-mrs_31cfeb93da298a54.mrs"),
    "Twitch_Domain": mrs("Twitch_domain-mrs_449a5e8084acdd99.mrs"),
    "Emby": mrs("Emby_domain-mrs_2f9d44394facab13.mrs"),
    "ACL_ProxyMedia": txt(ACLP + "ProxyMedia.list"),
    // 常用服务（新日）
    "Telegram": cls("Telegram_classical-rest_a10ac54bdba75cfe.yaml"),
    "Telegram_Domain": mrs("Telegram_domain-mrs_da57f262d121afe2.mrs"),
    "Telegram_IP": ips("Telegram_ipcidr-mrs_9f9c7386571fe662.mrs"),
    "Google": cls("Google_classical-rest_bac5fc473d665b26.yaml"),
    "Google_Domain": mrs("Google_domain-mrs_bf3ab049cabc9d56.mrs"),
    "Facebook": cls("Facebook_classical-rest_29f7afa153d0d58f.yaml"),
    "Facebook_Domain": mrs("Facebook_domain-mrs_34b1cdae86751d29.mrs"),
    "Meta_Domain": rp("domain", "mrs", "https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/meta.mrs"),
    "Instagram_Domain": mrs("Instagram_domain-mrs_4e9bcf7287f125ac.mrs"),
    "WhatsApp_Domain": mrs("Whatsapp_domain-mrs_44f7a8ecf6dc7e33.mrs"),
    "Line_Domain": mrs("Line_domain-mrs_825f50af92b53c9a.mrs"),
    "Spotify_Domain": mrs("Spotify_domain-mrs_41ab1792bfc28985.mrs"),
    "TikTok_Domain": mrs("TikTok_domain-mrs_48fd44c890a0784e.mrs"),
    "GitHub_Domain": mrs("GitHub_domain-mrs_e6c22fb59671e56e.mrs"),
    "Microsoft": mrs("Microsoft_domain-mrs_da6a9c1ccdacd1d9.mrs"),
    // 其余代理类（PROXY-Gate）
    "Amazon_Domain": mrs("Amazon_domain-mrs_4a6c32e895a0946e.mrs"),
    "ACL_ProxyLite": txt(ACLP + "ProxyLite.list"),
    "ACL_ProxyGFW": txt(ACLP + "ProxyGFWlist.list")
  };

  const PROVIDERS = Object.assign({}, AD_PROVIDERS, APPLE_PROVIDERS, EXTRA_PROVIDERS);

  // domain 类规则集不加 no-resolve；classical / ipcidr 可能含 IP，统一加 no-resolve
  const rs = (names, g) => names.map(n =>
    "RULE-SET," + n + "," + g + (PROVIDERS[n] && PROVIDERS[n].behavior === "domain" ? "" : ",no-resolve"));
  const sfx = (g, ...ds) => ds.map(d => "DOMAIN-SUFFIX," + d + "," + g);
  const dom = (g, ...ds) => ds.map(d => "DOMAIN," + d + "," + g);
  const ipc = (g, ...cs) => cs.map(c => (c.indexOf(":") >= 0 ? "IP-CIDR6," : "IP-CIDR,") + c + "," + g + ",no-resolve");

  fixed.rules = [
    // ---------- 1. 本地 ----------
    "GEOSITE,private,DIRECT",
    ...cidrs("DIRECT", `
      0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12
      192.0.0.0/24 192.0.2.0/24 192.31.196.0/24 192.52.193.0/24 192.88.99.0/24 192.168.0.0/16
      198.18.0.0/15 198.51.100.0/24 203.0.113.0/24 224.0.0.0/3
     
     
    `),
    "GEOIP,LAN,DIRECT,no-resolve",
    ...rs(["BM_Lan", "ACL_LAN"], "DIRECT"),
    "AND,((NETWORK,udp),(DST-PORT,443)),REJECT",


    // 检测站点优先走 PROXY-Gate，避免被宽泛的国内直连集覆盖
    ...sfx(PG, "browserleaks.com", "browserleaks.net", "surfshark.com"),
    ...dom(PG, "whoami.akamai.net", "whatismyip.akamai.com"),

    // ---------- 2. 苹果 Push（必须放在广告拦截之前） ----------
    ...APPLE_PUSH_RULES,

    // ---------- 3. 去广告 + 隐私（已内置误拦截放行域名） ----------
    ...AD_RULES,

    // ---------- 4. 苹果直连 ----------
    ...APPLE_RULES,

    // ---------- 5. 加密货币 App（先于国内规则，避免 aicoin 等被误判直连） ----------
    ...sfx(PG, "aicoin.com", "coinbase.com", "binance.com", "kraken.com", "crypto.com", "okx.com",
      "bybit.com", "bitget.com", "gemini.com", "metamask.io", "phantom.com", "trustwallet.com", "ledger.com"),

    // ---------- 6. 国内规则集（直连） ----------
    "GEOSITE,microsoft@cn,DIRECT",
    "GEOSITE,google-cn,DIRECT",
    ...rs(["ACL_ChinaMedia", "ACL_ChinaCompanyIP", "ACL_ChinaDomain", "ACL_Download"], "DIRECT"),

    // ---------- 7. AI ----------
    ...rs(["OpenAI_Domain"], AI),
    ...sfx(AI, "chatgpt.com"),
    ...dom(AI, "cdn.openaimerge.com", "setup.auth.openai.com", "cdn.workos.com", "forwarder.workos.com",
      "images.workoscdn.com", "workos.imgix.net", "setup.workos.com", "ct.sendgrid.net", "oaistatsig.com",
      "rum.browser-intake-datadoghq.com"),
    // Cloudflare 人机验证走 PROXY-Gate，避免与主站出口不一致触发验证死循环
    ...dom(PG, "challenges.cloudflare.com"),
    "DOMAIN-KEYWORD,openai," + AI,
    ...ipc(AI, "64.23.132.171/32"),
    ...rs(["Gemini"], AI),
    ...sfx(AI, "gemini.googleusercontent.com"),
    ...rs(["Anthropic", "Anthropic_Domain", "Anthropic_IP"], AI),
    ...sfx(AI, "claude.ai", "anthropic.com", "claudeusercontent.com", "claudeusercontent.com.cdn.cloudflare.net"),
    ...rs(["Grok_Domain", "Copilot_Domain", "Copilot_IP", "ACL_AI"], AI),
    "GEOSITE,openai," + AI,
    "GEOSITE,anthropic," + AI,
    "GEOSITE,google-gemini," + AI,
    "GEOSITE,perplexity," + AI,
    "GEOSITE,xai," + AI,
    "GEOSITE,github-copilot," + AI,
    "GEOSITE,category-ai-!cn," + AI,

    // ---------- 8. 海外媒体（美区媒体：精准 App 规则） ----------
    ...rs(["Netflix", "Netflix_Domain", "Netflix_IP", "Disney_Domain", "Twitch_Domain", "Emby"], US),
    "GEOSITE,netflix," + US,

    // ---------- 9. 常用服务（新日） ----------
    // YouTube
    ...sfx(SJ, "youtube.com", "youtube", "youtu.be", "yt.be", "googlevideo.com", "wide-youtube.l.google.com",
      "video.google.com", "yt-video-upload.l.google.com", "ytimg.com", "ytimg.l.google.com", "ggpht.com", "ggpht.cn"),
    ...dom(SJ, "yt3.ggpht.com", "yt3.googleusercontent.com"),
    ...sfx(SJ, "youtubei.googleapis.com", "youtube.googleapis.com", "youtubeembeddedplayer.googleapis.com",
      "youtube-nocookie.com", "youtube-ui.l.google.com", "withyoutube.com", "youtubeeducation.com",
      "youtubekids.com", "youtubegaming.com", "youtubefanfest.com", "youtubego.com",
      "youtubemobilesupport.com", "ads.youtube.com"),
    // Telegram（含补充 IP 段 / ASN）
    ...rs(["Telegram", "Telegram_Domain", "Telegram_IP"], SJ),
    ...ipc(SJ, "91.108.4.0/22", "91.108.8.0/22", "91.108.12.0/22", "91.108.16.0/22", "91.108.20.0/22",
      "91.108.56.0/22", "91.105.192.0/23", "149.154.160.0/20", "185.76.151.0/24"),
    "IP-ASN,62041," + SJ + ",no-resolve",
    "IP-ASN,62014," + SJ + ",no-resolve",
    "IP-ASN,59930," + SJ + ",no-resolve",
    // Meta（含补充 Meta 域名集）
    ...rs(["Facebook", "Facebook_Domain", "Meta_Domain", "Instagram_Domain", "WhatsApp_Domain"], SJ),
    "DOMAIN-KEYWORD,whatsapp," + SJ,
    ...sfx(SJ, "threads.com", "threads.net", "threadsusercontent.com", "meta.ai", "ai.meta.com", "muse.ai", "metaaivm.com"),
    ...ipc(SJ, "157.240.0.0/16", "31.13.64.0/18", "69.171.224.0/19", "173.252.64.0/18"),
    // X / LINE / Spotify / TikTok / GitHub / Microsoft
    ...sfx(SJ, "x.com", "twitter.com", "t.co", "twimg.com", "tweetdeck.com", "pscp.tv", "periscope.tv", "twtrdns.net"),
    ...rs(["Spotify_Domain"], SP),
    ...rs(["Line_Domain"], SJ),
    // ByteDance 国内域名直连，紧贴 TikTok 上方，避免抖音被 TikTok 集抢走
    ...rs(["ByteDance_CN_Domain"], "DIRECT"),
    ...rs(["TikTok_Domain", "GitHub_Domain", "Microsoft"], SJ),
    ...dom(SJ, "res.public.onecdn.static.microsoft"),
    ...sfx(SJ, "github.com", "githubusercontent.com"),
    // Google（放在 AI 之后）
    ...rs(["Google", "Google_Domain"], SJ),
    "DOMAIN-KEYWORD,google," + SJ,
    ...sfx(SJ, "googleapis.com"),
    "GEOSITE,tiktok," + SJ,
    "GEOSITE,youtube," + SJ,
    "GEOSITE,spotify," + SP,
    "GEOSITE,telegram," + SJ,
    "GEOSITE,twitter," + SJ,
    "GEOSITE,facebook," + SJ,
    "GEOSITE,instagram," + SJ,
    "GEOSITE,category-social-media-!cn," + SJ,
    "GEOSITE,google," + SJ,
    "GEOSITE,microsoft," + SJ,
    "GEOSITE,github," + SJ,

    // 海外媒体兜底（放在常用服务之后，避免截胡 YouTube / Spotify / TikTok）
    ...rs(["ACL_ProxyMedia"], US),
    "GEOSITE,category-media," + US,

    // ---------- 10. 其余代理类（PROXY-Gate） ----------
    ...sfx(PG, "keyruo.com", "speedtest.net", "speedtest.com", "ookla.com", "ooklaserver.net", "ookla.net", "speedtestcustom.com"),
    ...rs(["Amazon_Domain", "ACL_ProxyLite", "ACL_ProxyGFW"], PG),
    "GEOSITE,amazon," + PG,
    "GEOSITE,cloudflare," + PG,
    "GEOSITE,oracle," + PG,
    "GEOSITE,category-games-!cn," + PG,

    // ---------- 11. 国内兜底 ----------
    // Qing 自有直连（域名 + IP）+ ChinaMax_Domain -> 国外兜底 -> GEOIP
    ...rs(["Qing_Direct", "Qing_Direct_IP", "ChinaMax_Domain"], "DIRECT"),
    ...rs(["Global_Domain", "Global_IP"], PG),
    "GEOSITE,cn,DIRECT",  // 国内兜底：自有直连集与 ChinaMax 在前，此处补漏
    "GEOIP,CN,DIRECT,no-resolve",

    "MATCH," + PG
  ];

  // 去重（保留首次出现的位置，不改变匹配顺序）
  fixed.rules = [...new Set(fixed.rules)];

  fixed["rule-providers"] = PROVIDERS;

  // IPv6 写死关闭（最后强制，覆盖订阅/覆写带入的任何值）
  fixed.ipv6 = false;
  if (fixed.dns && typeof fixed.dns === "object") {
    fixed.dns.ipv6 = false;
    delete fixed.dns["fake-ip-range6"];
    if (fixed.dns["fake-ip-range"] && String(fixed.dns["fake-ip-range"]).includes(":"))
      fixed.dns["fake-ip-range"] = "198.18.0.1/16";
  }
  if (fixed.tun && typeof fixed.tun === "object") {
    delete fixed.tun.ipv6;
    delete fixed.tun["inet6-address"];
    delete fixed.tun["inet6-route-address"];
    delete fixed.tun["inet6-route-exclude-address"];
  }
  (fixed.proxies || []).forEach(x => { if (x && typeof x === "object") { x["ip-version"] = "ipv4"; delete x.ipv6; } });

  return fixed;
}
