/* robgantz.dev isometric architecture diagram. Plain SVG, no libraries. */
(function(){
'use strict';
var K = 54;                                   // grid unit in px
var LANE = {
  req:{c:'#22D3EE', top:['#1A4A63','#0F2C40'], l:'#0A1E2E', r:'#0D2739', name:'Request path'},
  dep:{c:'#A78BFA', top:['#3A2F66','#221C40'], l:'#151229', r:'#1B1735', name:'Deploy path'},
  mon:{c:'#F59E0B', top:['#5A3E12','#33240C'], l:'#1E1607', r:'#281C09', name:'Monitoring loop'}
};
var CAPTION = {
  all:'Three paths: how a page reaches you, how changes ship, and how the site watches itself.',
  req:'Your browser looks up the domain in Route 53, connects to the nearest CloudFront edge over TLS, and CloudFront reads the files from a private S3 bucket.',
  dep:'A push to main gets short-lived AWS credentials through OIDC, uploads the site, and clears the cache. Terraform changes are planned on the pull request and applied after approval.',
  mon:'Every 5 minutes a Lambda checks the live site, stores the result, publishes metrics, and feeds the public status page. Alarms email me if anything is off.'
};

// x, y, w, d are top-down grid units; h is height in grid units
var NODES = [
  {id:'github', lane:'dep', x:0, y:0, w:1.6, d:1.4, h:0.85, g:'GH', name:'GitHub Actions', sub:'CI/CD',
   addr:'.github/workflows/deploy.yml, terraform.yml',
   desc:'Every push to main runs tests, deploys the site, and smoke-tests every page. Pull requests that touch Terraform get a plan, and applying it waits for my approval.',
   facts:['No stored AWS keys: credentials come from OIDC and last an hour','Smoke test checks each page and the security headers after deploy','fmt check and Lambda unit tests run before any plan'],
   codeLabel:'deploy.yml (trimmed)', lang:'yaml',
   code:'permissions:\n  id-token: write\n  contents: read\n\njobs:\n  deploy:\n    steps:\n      - name: Unit tests\n        run: node --test tests/playground.test.js\n      - uses: aws-actions/configure-aws-credentials@v6\n        with:\n          role-to-assume: ${{ secrets.AWS_ROLE_ARN }}\n          aws-region: us-east-1\n      - name: Upload site and invalidate cache\n        run: ./scripts/deploy.sh\n      - name: Smoke test\n        run: ...'},
  {id:'iam', lane:'dep', x:2.8, y:0, w:1.4, d:1.4, h:0.68, g:'IAM', name:'IAM roles via OIDC', sub:'3 scoped roles',
   addr:'aws_iam_openid_connect_provider.github',
   desc:'GitHub proves which repo and branch is asking, and AWS hands back temporary credentials. Each workflow gets its own role with only what it needs.',
   facts:['deploy: upload files and invalidate the cache, main branch only','plan: read-only, for pull requests','apply: production environment, after approval'],
   codeLabel:'github_oidc.tf (trimmed)', lang:'hcl',
   code:'resource "aws_iam_role_policy" "github_deploy" {\n  name = "deploy-site"\n  role = aws_iam_role.github_deploy.id\n  policy = jsonencode({\n    Version = "2012-10-17"\n    Statement = [\n      {\n        Sid      = "UploadSiteFiles"\n        Effect   = "Allow"\n        Action   = "s3:PutObject"\n        Resource = "${aws_s3_bucket.site.arn}/*"\n      },\n      {\n        Sid      = "InvalidateCache"\n        Effect   = "Allow"\n        Action   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]\n        Resource = aws_cloudfront_distribution.site.arn\n      },\n    ]\n  })\n}'},
  {id:'tfstate', lane:'dep', cyl:true, x:5.2, y:0, w:1.4, d:1.4, h:1.02, g:'TF', name:'Terraform state', sub:'S3 backend',
   addr:'terraform { backend "s3" {} }',
   desc:'Terraform\'s record of everything on this page lives in a private, versioned S3 bucket with native locking, so two runs can\'t collide.',
   facts:['Whole stack imported with no changes to live settings','Bucket name passed at init, so IDs stay out of the repo','Native S3 locking, no separate lock table'],
   codeLabel:'versions.tf (trimmed)', lang:'hcl',
   code:'terraform {\n  required_version = ">= 1.10"\n\n  # State lives in a private, versioned S3 bucket with native S3 locking.\n  # Bucket name is passed at init time so the account ID stays out of the repo:\n  #   terraform init -backend-config=backend.hcl\n  backend "s3" {}\n}'},
  {id:'budget', lane:'dep', x:7.8, y:.1, w:1.1, d:1.1, h:0.51, g:'$', name:'Budget alarm', sub:'$5 / month cap',
   addr:'aws_budgets_budget.monthly',
   desc:'A cost guardrail. It emails me at 80% of a $5 monthly budget, or if the forecast says I\'ll pass it. The site normally runs well under a dollar a month.',
   facts:['Actual spend alert at 80%','Forecast alert at 100%','Same inbox as the uptime alerts'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'resource "aws_budgets_budget" "monthly" {\n  name         = "robgantz-monthly"\n  budget_type  = "COST"\n  limit_amount = tostring(var.monthly_budget_usd)\n  limit_unit   = "USD"\n  time_unit    = "MONTHLY"\n\n  notification {\n    comparison_operator        = "GREATER_THAN"\n    threshold                  = 80\n    threshold_type             = "PERCENTAGE"\n    notification_type          = "ACTUAL"\n    subscriber_email_addresses = [var.alert_email]\n  }\n}'},

  {id:'visitor', lane:'req', x:0, y:3.1, w:1.4, d:1.2, h:0.37, screen:true, g:'', name:'Your browser', sub:'not in Terraform',
   addr:'the visitor',
   desc:'Looks up robgantz.dev in DNS, then connects to the nearest CloudFront edge over HTTPS. Every response comes back with strict security headers.',
   facts:['HTTP/3 and HTTP/2, over IPv4 or IPv6','Plain HTTP is redirected to HTTPS at the edge','No cookies, no third-party scripts beyond privacy-friendly analytics'],
   codeLabel:'response headers (abridged)', lang:'txt',
   code:'strict-transport-security: max-age=63072000; includeSubDomains; preload\ncontent-security-policy: default-src \'self\'; script-src \'self\' https://gc.zgo.at; ...\nx-frame-options: DENY\nreferrer-policy: strict-origin-when-cross-origin\nx-content-type-options: nosniff\ncross-origin-opener-policy: same-origin\npermissions-policy: camera=(), microphone=(), geolocation=(), ...'},
  {id:'route53', lane:'req', x:2.4, y:3.1, w:1.3, d:1.2, h:0.77, g:'R53', name:'Route 53', sub:'DNS + email auth',
   addr:'aws_route53_zone.main + 11 records',
   desc:'Hosts the robgantz.dev zone. Apex and www are alias records pointing at CloudFront, and the email records control who is allowed to send as the domain.',
   facts:['CAA: only Amazon may issue certificates, no wildcards','SPF, DKIM, and DMARC set to quarantine','IPv4 and IPv6 aliases for apex and www'],
   codeLabel:'dns.tf (trimmed)', lang:'hcl',
   code:'resource "aws_route53_record" "caa" {\n  zone_id = aws_route53_zone.main.zone_id\n  name    = var.site_domain\n  type    = "CAA"\n  ttl     = 3600\n  records = [\n    "0 issue \\"amazon.com\\"",\n    "0 issue \\"amazontrust.com\\"",\n    "0 issuewild \\";\\"",\n    # ...\n  ]\n}\n\nresource "aws_route53_record" "dmarc" {\n  name    = "_dmarc.${var.site_domain}"\n  type    = "TXT"\n  # Quarantine mail that fails SPF/DKIM alignment.\n  records = ["v=DMARC1; p=quarantine; rua=mailto:${var.alert_email}; fo=1"]\n}'},
  {id:'cloudfront', lane:'req', x:4.6, y:2.8, w:1.9, d:1.8, h:1.36, g:'CF', name:'CloudFront', sub:'edge, TLS, headers',
   addr:'aws_cloudfront_distribution.site',
   desc:'Serves the site from edge locations, handles TLS, and adds the security headers. A small function redirects www and the default CloudFront hostname to robgantz.dev.',
   facts:['HTTP/2 and HTTP/3, compression, cache-optimized policy','Viewer-request function for the canonical host redirect','Headers policy: CSP, HSTS preload, frames denied'],
   codeLabel:'site.tf (trimmed)', lang:'hcl',
   code:'resource "aws_cloudfront_distribution" "site" {\n  aliases             = [var.site_domain, local.www_domain]\n  http_version        = "http2and3"\n  is_ipv6_enabled     = true\n  price_class         = "PriceClass_100"\n  default_root_object = "index.html"\n\n  origin {\n    origin_id                = "s3-site"\n    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name\n    origin_access_control_id = aws_cloudfront_origin_access_control.site.id\n  }\n\n  default_cache_behavior {\n    viewer_protocol_policy     = "redirect-to-https"\n    compress                   = true\n    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id\n\n    function_association {\n      event_type   = "viewer-request"\n      function_arn = aws_cloudfront_function.canonical_host.arn\n    }\n  }\n}'},
  {id:'acm', lane:'req', x:4.95, y:5.05, w:1.2, d:.9, h:0.48, g:'ACM', name:'ACM certificate', sub:'TLS, auto-renews',
   addr:'aws_acm_certificate.site',
   desc:'The TLS certificate for robgantz.dev and www. It is validated through DNS records in Route 53 and renewed by AWS automatically.',
   facts:['DNS validation, so renewal needs no action','Certificate Transparency logging on','An alarm fires if fewer than 21 days remain'],
   codeLabel:'site.tf (trimmed)', lang:'hcl',
   code:'resource "aws_acm_certificate" "site" {\n  domain_name               = var.site_domain\n  subject_alternative_names = [var.site_domain, local.www_domain]\n  validation_method         = "DNS"\n  key_algorithm             = "RSA_2048"\n\n  options {\n    certificate_transparency_logging_preference = "ENABLED"\n  }\n\n  lifecycle {\n    prevent_destroy = true\n  }\n}'},
  {id:'s3', lane:'req', cyl:true, x:7.6, y:2.9, w:1.6, d:1.6, h:1.27, g:'S3', name:'S3 site bucket', sub:'private origin',
   addr:'aws_s3_bucket.site',
   desc:'Holds the HTML, CSS, and JS. It is fully private: the bucket policy lets only this one CloudFront distribution read it, using signed requests through Origin Access Control.',
   facts:['All public access blocked, ACLs disabled','Encrypted at rest, customer-provided keys blocked','prevent_destroy guards against accidental deletion'],
   codeLabel:'site.tf (trimmed)', lang:'hcl',
   code:'resource "aws_s3_bucket_policy" "site" {\n  bucket = aws_s3_bucket.site.id\n  policy = jsonencode({\n    Version = "2012-10-17"\n    Statement = [{\n      Sid       = "AllowCloudFrontRead"\n      Effect    = "Allow"\n      Principal = { Service = "cloudfront.amazonaws.com" }\n      Action    = "s3:GetObject"\n      Resource  = "${aws_s3_bucket.site.arn}/*"\n      Condition = {\n        StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.site.arn }\n      }\n    }]\n  })\n}'},

  {id:'eventbridge', lane:'mon', x:.3, y:6.9, w:1.2, d:1.1, h:0.59, g:'EB', name:'EventBridge', sub:'every 5 minutes',
   addr:'aws_cloudwatch_event_rule.uptime',
   desc:'A schedule that starts the uptime check every 5 minutes, around the clock.',
   facts:['rate(5 minutes), about 8,600 checks a month','Lambda permission scoped to this one rule','Costs nothing at this volume'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'resource "aws_cloudwatch_event_rule" "uptime" {\n  name                = local.uptime_name\n  description         = "Run the uptime check every 5 minutes"\n  schedule_expression = "rate(5 minutes)"\n}\n\nresource "aws_cloudwatch_event_target" "uptime" {\n  rule = aws_cloudwatch_event_rule.uptime.name\n  arn  = aws_lambda_function.uptime.arn\n}'},
  {id:'lambda', lane:'mon', x:2.6, y:6.8, w:1.4, d:1.3, h:1.02, g:'λ', name:'Uptime check', sub:'Lambda, Python',
   addr:'aws_lambda_function.uptime',
   desc:'Requests the live site the way a visitor would, then checks the status code, response time, security headers, and days left on the certificate.',
   facts:['Python 3.13 on arm64, 128 MB','Writes /status/status.json for the public status page','10 unit tests run in CI before any change ships'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'resource "aws_lambda_function" "uptime" {\n  function_name    = local.uptime_name\n  description      = "Checks ${var.site_domain} every 5 minutes and publishes the status page data"\n  role             = aws_iam_role.uptime.arn\n  runtime          = "python3.13"\n  architectures    = ["arm64"]\n  handler          = "uptime_check.handler"\n  filename         = data.archive_file.uptime.output_path\n  source_code_hash = data.archive_file.uptime.output_base64sha256\n  memory_size      = 128\n  timeout          = 30\n}'},
  {id:'dynamodb', lane:'mon', cyl:true, x:4.95, y:6.8, w:1.3, d:1.3, h:0.85, g:'DDB', name:'DynamoDB', sub:'daily history',
   addr:'aws_dynamodb_table.uptime',
   desc:'Keeps one rolled-up item per day of check results for the status page. Items expire on their own after 40 days, so the table never grows.',
   facts:['On-demand billing, pennies a month','TTL on the expires attribute','Feeds the daily history on the status page'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'# Check history: one item per day, expires after 40 days\nresource "aws_dynamodb_table" "uptime" {\n  name         = "robgantz-uptime"\n  billing_mode = "PAY_PER_REQUEST"\n  hash_key     = "pk"\n  range_key    = "sk"\n\n  ttl {\n    attribute_name = "expires"\n    enabled        = true\n  }\n}'},
  {id:'cloudwatch', lane:'mon', x:7.3, y:6.8, w:1.5, d:1.3, h:0.85, g:'CW', name:'CloudWatch', sub:'metrics + 4 alarms',
   addr:'aws_cloudwatch_metric_alarm.site["..."]',
   desc:'The check publishes availability, latency, header, and certificate metrics. Four alarms watch them, including one that fires if the checker itself goes quiet.',
   facts:['site-down: failed checks for 10 minutes','checker-stale: no results for 15 minutes','security-headers and cert-expiring'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'locals {\n  alarms = {\n    site-down = {\n      description = "Site failed health checks for 10 minutes"\n      metric      = "Availability"\n      period      = 300\n      evaluations = 2\n    }\n    checker-stale = {\n      description = "No health check results for 15 minutes: the checker itself may be down"\n      statistic   = "SampleCount"\n      missing     = "breaching"\n    }\n    # security-headers, cert-expiring ...\n  }\n}\n\nresource "aws_cloudwatch_metric_alarm" "site" {\n  for_each      = local.alarms\n  alarm_name    = "robgantz-${each.key}"\n  namespace     = "RobGantz/Uptime"\n  alarm_actions = [aws_sns_topic.alerts.arn]\n  ok_actions    = [aws_sns_topic.alerts.arn]\n}'},
  {id:'sns', lane:'mon', x:9.6, y:6.9, w:1.2, d:1.1, h:0.68, g:'SNS', name:'SNS alerts', sub:'email',
   addr:'aws_sns_topic.alerts',
   desc:'Alarm and recovery notifications land in my inbox, so I hear about a problem before a visitor does.',
   facts:['Sends both alarm and back-to-OK messages','One topic shared by every alarm','Email subscription confirmed once'],
   codeLabel:'monitoring.tf (trimmed)', lang:'hcl',
   code:'resource "aws_sns_topic" "alerts" {\n  name = "robgantz-alerts"\n}\n\nresource "aws_sns_topic_subscription" "email" {\n  topic_arn = aws_sns_topic.alerts.arn\n  protocol  = "email"\n  endpoint  = var.alert_email\n}'}
];

// Connections run along the ground, in top-down grid points
var EDGES = [
  {lane:'req', a:'visitor', b:'route53', pts:[[1.4,3.7],[2.4,3.7]], label:'DNS'},
  {lane:'req', a:'route53', b:'cloudfront', pts:[[3.7,3.7],[4.6,3.7]], label:'alias'},
  {lane:'req', a:'cloudfront', b:'s3', pts:[[6.5,3.7],[7.6,3.7]], label:'signed read'},
  {lane:'req', a:'acm', b:'cloudfront', pts:[[5.55,5.05],[5.55,4.6]], label:'TLS'},
  {lane:'dep', a:'github', b:'iam', pts:[[1.6,.7],[2.8,.7]], label:'OIDC'},
  {lane:'dep', a:'iam', b:'tfstate', pts:[[4.2,.7],[5.2,.7]], label:'plan/apply'},
  {lane:'dep', a:'iam', b:'s3', pts:[[3.5,1.4],[3.5,2.2],[8.4,2.2],[8.4,2.9]], label:'upload'},
  {lane:'dep', a:'iam', b:'cloudfront', pts:[[5.55,2.2],[5.55,2.8]], label:'invalidate'},
  {lane:'mon', a:'eventbridge', b:'lambda', pts:[[1.5,7.45],[2.6,7.45]], label:'5 min'},
  {lane:'mon', a:'lambda', b:'dynamodb', pts:[[4.0,7.45],[4.95,7.45]], label:'store'},
  {lane:'mon', a:'lambda', b:'cloudwatch', pts:[[3.3,8.1],[3.3,8.7],[8.05,8.7],[8.05,8.1]], label:'metrics'},
  {lane:'mon', a:'cloudwatch', b:'sns', pts:[[8.8,7.45],[9.6,7.45]], label:'alarm'},
  {lane:'mon', a:'lambda', b:'cloudfront', pts:[[3.0,6.8],[3.0,4.45],[4.6,4.45]], label:'probe'},
  {lane:'mon', a:'lambda', b:'s3', pts:[[3.7,6.8],[3.7,6.35],[8.4,6.35],[8.4,4.5]], label:'status.json'}
];

var NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent){ var e=document.createElementNS(NS, tag); for(var k in attrs) e.setAttribute(k, attrs[k]); if(parent) parent.appendChild(e); return e; }
function P(x, y, z){ return [(x - y) * K, (x + y) * K / 2 - (z || 0) * K]; }
function pts(arr){ return arr.map(function(p){ return p[0].toFixed(1)+','+p[1].toFixed(1); }).join(' '); }

var svg = document.getElementById('iso');
var defs = el('defs', {}, svg);
var blur = el('filter', {id:'iso-blur', x:'-50%', y:'-50%', width:'200%', height:'200%'}, defs);
el('feGaussianBlur', {stdDeviation:'14'}, blur);
Object.keys(LANE).forEach(function(k){
  var g = el('linearGradient', {id:'iso-top-'+k, x1:'0', y1:'0', x2:'1', y2:'1'}, defs);
  el('stop', {offset:'0', 'stop-color':LANE[k].top[0]}, g); el('stop', {offset:'1', 'stop-color':LANE[k].top[1]}, g);
  var s = el('linearGradient', {id:'iso-side-'+k, x1:'0', y1:'0', x2:'0', y2:'1'}, defs);
  el('stop', {offset:'0', 'stop-color':LANE[k].c, 'stop-opacity':'.22'}, s); el('stop', {offset:'1', 'stop-color':LANE[k].c, 'stop-opacity':'0'}, s);
});

var root = el('g', {}, svg);

// Ground slab with a faint grid and lane strips
var G0 = [-.45, -.5], G1 = [11.2, 9.15];
var slab = el('g', {}, root);
var gc = [P(G0[0],G0[1]), P(G1[0],G0[1]), P(G1[0],G1[1]), P(G0[0],G1[1])];
el('polygon', {points:pts([P(G0[0],G1[1]), P(G1[0],G1[1]), P(G1[0],G1[1],-.18), P(G0[0],G1[1],-.18)]), fill:'#081325'}, slab);
el('polygon', {points:pts([P(G1[0],G0[1]), P(G1[0],G1[1]), P(G1[0],G1[1],-.18), P(G1[0],G0[1],-.18)]), fill:'#0A182D'}, slab);
el('polygon', {points:pts(gc), fill:'#0B1930', stroke:'#16304F', 'stroke-width':'1'}, slab);
var gridG = el('g', {stroke:'#122744', 'stroke-width':'.6', opacity:'.7'}, slab);
for (var gx = Math.ceil(G0[0]); gx <= G1[0]; gx++) el('line', {x1:P(gx,G0[1])[0], y1:P(gx,G0[1])[1], x2:P(gx,G1[1])[0], y2:P(gx,G1[1])[1]}, gridG);
for (var gy = Math.ceil(G0[1]); gy <= G1[1]; gy++) el('line', {x1:P(G0[0],gy)[0], y1:P(G0[0],gy)[1], x2:P(G1[0],gy)[0], y2:P(G1[0],gy)[1]}, gridG);
[['dep',-.45,1.75],['req',2.45,5.25],['mon',6.45,9.15]].forEach(function(s){
  el('polygon', {points:pts([P(G0[0]+.15,s[1]), P(G1[0]-.15,s[1]), P(G1[0]-.15,s[2]), P(G0[0]+.15,s[2])]), fill:LANE[s[0]].c, opacity:'.035'}, slab);
  // lane name painted on the ground, along the near edge
  var o = P(G0[0]+.3, s[2]-.18);
  var t = el('text', {transform:'translate('+o[0]+','+o[1]+') matrix(1,0.5,-1,0.5,0,0)', fill:LANE[s[0]].c, opacity:'.6', 'font-family':'Geist Mono, monospace', 'font-size':'11', 'font-weight':'600', 'letter-spacing':'2.5'}, slab);
  t.textContent = LANE[s[0]].name.toUpperCase();
});

// Edges
var edgeLayer = el('g', {}, root), edgeEls = [];
EDGES.forEach(function(e){
  var g = el('g', {'class':'iso-edge'}, edgeLayer);
  var d = e.pts.map(function(p, i){ var s=P(p[0],p[1],.01); return (i?'L':'M')+s[0].toFixed(1)+' '+s[1].toFixed(1); }).join(' ');
  el('path', {d:d, 'class':'iso-base', stroke:LANE[e.lane].c}, g);
  el('path', {d:d, 'class':'iso-flow', stroke:'#ffffff'}, g);
  var last = e.pts[e.pts.length-1], prev = e.pts[e.pts.length-2];
  var a = P(last[0],last[1]), b = P(prev[0],prev[1]), ang = Math.atan2(a[1]-b[1], a[0]-b[0]);
  el('polygon', {points:'0,0 -8,-4 -8,4', fill:LANE[e.lane].c, transform:'translate('+a[0].toFixed(1)+','+a[1].toFixed(1)+') rotate('+(ang*180/Math.PI).toFixed(1)+')', opacity:'.8'}, g);
  // label at the midpoint of the longest segment
  var best=0, bi=0; for (var i=1;i<e.pts.length;i++){ var L=Math.hypot(e.pts[i][0]-e.pts[i-1][0], e.pts[i][1]-e.pts[i-1][1]); if(L>best){best=L;bi=i;} }
  var m = P((e.pts[bi][0]+e.pts[bi-1][0])/2, (e.pts[bi][1]+e.pts[bi-1][1])/2);
  var lt = el('text', {'class':'iso-elbl', x:m[0].toFixed(1), y:(m[1]-7).toFixed(1), 'text-anchor':'middle', fill:LANE[e.lane].c}, g);
  lt.textContent = e.label;
  edgeEls.push({e:e, g:g});
});

// Nodes, painted back to front
var nodeLayer = el('g', {}, root), labelLayer = el('g', {}, root), nodeEls = {};
NODES.slice().sort(function(a,b){ return (a.x+a.w+a.y+a.d) - (b.x+b.w+b.y+b.d); }).forEach(function(n){
  var L = LANE[n.lane];
  var g = el('g', {'class':'iso-node', tabindex:'0', role:'button', 'aria-label':n.name+': '+n.sub}, nodeLayer);
  var c = P(n.x+n.w/2, n.y+n.d/2);
  el('ellipse', {'class':'iso-glow', cx:c[0], cy:c[1]+4, rx:(n.w+n.d)*K*.62, ry:(n.w+n.d)*K*.3, fill:L.c, filter:'url(#iso-blur)'}, g);
  var lift = el('g', {'class':'iso-lift'}, g);
  var x=n.x, y=n.y, w=n.w, d=n.d, h=n.h;
  if (n.cyl){
    var cx=x+w/2, cy=y+d/2, r=Math.min(w,d)/2;
    var cb=P(cx,cy,0), ct=P(cx,cy,h), rx=r*K*Math.SQRT2, ry=rx/2;
    el('path', {d:'M'+(cb[0]-rx)+' '+ct[1]+' L'+(cb[0]-rx)+' '+cb[1]+' A'+rx+' '+ry+' 0 0 0 '+(cb[0]+rx)+' '+cb[1]+' L'+(cb[0]+rx)+' '+ct[1]+' Z', fill:L.r}, lift);
    el('path', {d:'M'+(cb[0]-rx)+' '+ct[1]+' L'+(cb[0]-rx)+' '+cb[1]+' A'+rx+' '+ry+' 0 0 0 '+(cb[0]+rx)+' '+cb[1]+' L'+(cb[0]+rx)+' '+ct[1]+' Z', fill:'url(#iso-side-'+n.lane+')'}, lift);
    // banding rings for a storage look
    [.33,.66].forEach(function(f){ var yy=cb[1]-h*K*f; el('path', {d:'M'+(cb[0]-rx)+' '+yy+' A'+rx+' '+ry+' 0 0 0 '+(cb[0]+rx)+' '+yy, fill:'none', stroke:L.c, 'stroke-opacity':'.25'}, lift); });
    el('ellipse', {'class':'iso-top', cx:ct[0], cy:ct[1], rx:rx, ry:ry, fill:'url(#iso-top-'+n.lane+')'}, lift);
    el('ellipse', {'class':'iso-rim', cx:ct[0], cy:ct[1], rx:rx, ry:ry, fill:'none', stroke:L.c, 'stroke-width':'1.2'}, lift);
  } else {
    var t00=P(x,y,h), t10=P(x+w,y,h), t11=P(x+w,y+d,h), t01=P(x,y+d,h), b10=P(x+w,y,0), b11=P(x+w,y+d,0), b01=P(x,y+d,0);
    el('polygon', {points:pts([t01,t11,b11,b01]), fill:L.l}, lift);
    el('polygon', {points:pts([t01,t11,b11,b01]), fill:'url(#iso-side-'+n.lane+')', opacity:'.6'}, lift);
    el('polygon', {points:pts([t10,t11,b11,b10]), fill:L.r}, lift);
    el('polygon', {points:pts([t10,t11,b11,b10]), fill:'url(#iso-side-'+n.lane+')'}, lift);
    el('polygon', {'class':'iso-top', points:pts([t00,t10,t11,t01]), fill:'url(#iso-top-'+n.lane+')'}, lift);
    el('polygon', {'class':'iso-rim', points:pts([t00,t10,t11,t01]), fill:'none', stroke:L.c, 'stroke-width':'1.2', 'stroke-linejoin':'round'}, lift);
    el('polyline', {points:pts([t01,t11,t10]), fill:'none', stroke:'#ffffff', 'stroke-opacity':'.18'}, lift);
    if (n.screen){
      // a little monitor standing on the slab
      var s0=P(x+.25,y+.2,h), s1=P(x+w-.25,y+.2,h), s2=P(x+w-.25,y+.2,h+.75), s3=P(x+.25,y+.2,h+.75);
      el('polygon', {points:pts([s0,s1,s2,s3]), fill:'#0B1F33', stroke:L.c, 'stroke-width':'1.2'}, lift);
      var i0=P(x+.33,y+.2,h+.1), i1=P(x+w-.33,y+.2,h+.1), i2=P(x+w-.33,y+.2,h+.66), i3=P(x+.33,y+.2,h+.66);
      el('polygon', {'class':'iso-top', points:pts([i0,i1,i2,i3]), fill:'url(#iso-top-req)'}, lift);
      [.5,.38,.26].forEach(function(z, k){ var a=P(x+.45,y+.2,h+z), b=P(x+.45+(k===0?.5:.35),y+.2,h+z); el('line', {x1:a[0],y1:a[1],x2:b[0],y2:b[1], stroke:L.c, 'stroke-opacity':k?'.4':'.9', 'stroke-width':'2', 'stroke-linecap':'round'}, lift); });
    }
  }
  if (n.g){
    var tc = P(x+w/2, y+d/2, h);
    var fs = Math.min(15, 9 + Math.min(w,d)*4);
    var gl = el('text', {'class':'iso-glyph', transform:'translate('+tc[0].toFixed(1)+','+tc[1].toFixed(1)+') matrix(1,0.5,-1,0.5,0,0)', 'text-anchor':'middle', 'dominant-baseline':'central', fill:L.c, 'font-size':fs}, lift);
    gl.textContent = n.g;
  }
  // floating label above the block
  var top = n.screen ? P(x+w/2, y+.2, h+.75) : P(x+w/2, y+d/2, h);
  var ly = top[1] - (n.cyl ? Math.min(w,d)/2*K*.72 : (n.screen ? 6 : d*K*.5)) - 16;
  var lg = el('g', {'class':'iso-lbl'}, labelLayer);
  var tw = n.name.length*6.9 + 20, tw2 = Math.max(tw, n.sub.length*6.3 + 20);
  var r1 = el('rect', {'class':'iso-pill', x:(top[0]-tw/2).toFixed(1), y:(ly-11).toFixed(1), width:tw.toFixed(1), height:22, rx:7}, lg);
  var t1 = el('text', {'class':'iso-t', x:top[0].toFixed(1), y:(ly+4).toFixed(1), 'text-anchor':'middle'}, lg); t1.textContent = n.name;
  var t2 = el('text', {'class':'iso-s', x:top[0].toFixed(1), y:(ly+22).toFixed(1), 'text-anchor':'middle'}, lg); t2.textContent = n.sub;
  lg._r = r1; lg._w = [tw, tw2]; lg._x = top[0]; lg._y = ly;
  nodeEls[n.id] = {n:n, g:g, label:lg};
});

// Fit the viewBox to the content
var bb = root.getBBox(), pad = 22;
svg.setAttribute('viewBox', [bb.x-pad, bb.y-pad, bb.width+pad*2, bb.height+pad*2].map(function(v){return v.toFixed(0);}).join(' '));

// --- Interaction ------------------------------------------------------------
var panel = document.getElementById('iso-panel'), caption = document.getElementById('iso-caption');
var mode = 'all', selected = null, hoverId = null;

function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function highlight(code, lang){
  var h = esc(code);
  if (lang === 'txt') return h.replace(/^([a-z-]+):/gm, '<span class="r">$1</span>:');
  h = h.replace(/(#[^\n]*)/g, '<span class="c">$1</span>');
  h = h.replace(/("(?:[^"\\\n]|\\.)*")/g, function(m){ return m.indexOf('class=')>=0 ? m : '<span class="s">'+m+'</span>'; });
  if (lang === 'hcl') h = h.replace(/\b(resource|data|locals|terraform|backend|for_each|jsonencode|tostring)\b/g, '<span class="k">$1</span>');
  if (lang === 'yaml') h = h.replace(/^(\s*-?\s*)([a-z][\w-]*):/gm, '$1<span class="k">$2</span>:');
  h = h.replace(/\b(\d+(?:\.\d+)?)\b(?![^<]*>)/g, '<span class="n">$1</span>');
  return h;
}
function render(id){
  var n = nodeEls[id].n, L = LANE[n.lane];
  panel.style.setProperty('--c', L.c);
  panel.innerHTML =
    '<span class="tag" style="color:'+L.c+';border-color:'+L.c+'55;background:'+L.c+'14">'+L.name+'</span>'+
    '<h3>'+esc(n.name)+'</h3><div class="addr">'+esc(n.addr)+'</div>'+
    '<p>'+esc(n.desc)+'</p><ul>'+n.facts.map(function(f){return '<li>'+esc(f)+'</li>';}).join('')+'</ul>'+
    '<div class="codehead"><span>'+esc(n.codeLabel)+'</span><span>'+(n.lang==='txt'?'HTTP':n.lang.toUpperCase())+'</span></div>'+
    '<pre><code>'+highlight(n.code, n.lang)+'</code></pre>';
}
function refresh(){
  var focus = hoverId || selected;
  Object.keys(nodeEls).forEach(function(id){
    var o = nodeEls[id], inMode = mode==='all' || o.n.lane===mode;
    var linked = focus && (id===focus || EDGES.some(function(e){ return (e.a===focus&&e.b===id)||(e.b===focus&&e.a===id); }));
    o.g.classList.toggle('iso-sel', id===focus);
    var on = id===focus, lb = o.label, wv = lb._w[on?1:0];
    lb.classList.toggle('iso-on', on); lb.style.setProperty('--lc', LANE[o.n.lane].c);
    lb._r.setAttribute('x', (lb._x - wv/2).toFixed(1)); lb._r.setAttribute('width', wv.toFixed(1)); lb._r.setAttribute('height', on ? 38 : 22);
    var touched = mode!=='all' && EDGES.some(function(e){ return e.lane===mode && (e.a===id||e.b===id); });
    var dim = hoverId ? !linked : !(inMode || touched);
    o.g.classList.toggle('iso-dim', dim); o.label.classList.toggle('iso-dim', dim);
  });
  edgeEls.forEach(function(x){
    var hot = hoverId ? (x.e.a===hoverId || x.e.b===hoverId) : (mode!=='all' && x.e.lane===mode);
    var dim = hoverId ? !hot : (mode!=='all' && x.e.lane!==mode);
    // restart the animation each time an edge turns hot
    if (hot && !x.g.classList.contains('iso-hot')){ x.g.classList.remove('iso-hot'); void x.g.getBBox(); }
    x.g.classList.toggle('iso-hot', hot); x.g.classList.toggle('iso-dim', dim);
  });
}
Object.keys(nodeEls).forEach(function(id){
  var g = nodeEls[id].g;
  g.addEventListener('pointerenter', function(e){ if(e.pointerType==='mouse'){ hoverId=id; render(id); refresh(); } });
  g.addEventListener('pointerleave', function(e){ if(e.pointerType==='mouse'){ hoverId=null; if(selected) render(selected); refresh(); } });
  g.addEventListener('click', function(){ selected=id; render(id); refresh(); });
  g.addEventListener('focus', function(){ selected=id; render(id); refresh(); });
  g.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); selected=id; render(id); refresh(); } });
});
Array.prototype.forEach.call(document.querySelectorAll('.iso-paths button'), function(b){
  b.addEventListener('click', function(){
    mode = b.getAttribute('data-path');
    Array.prototype.forEach.call(document.querySelectorAll('.iso-paths button'), function(x){ x.setAttribute('aria-pressed', x===b ? 'true':'false'); });
    caption.textContent = CAPTION[mode];
    if (mode !== 'all' && selected && nodeEls[selected].n.lane !== mode){
      selected = {req:'cloudfront', dep:'iam', mon:'lambda'}[mode]; render(selected);
    }
    refresh();
  });
});
selected = 'cloudfront'; render(selected); refresh();
})();
