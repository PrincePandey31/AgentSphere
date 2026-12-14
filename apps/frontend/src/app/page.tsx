export const dynamic = "force-dynamic";
type State = "Online" | "Unavailable";
async function probe(url: string): Promise<{ online: boolean; data: Record<string, unknown> }> {
  try {
    const response = await fetch(url, {cache: "no-store", signal: AbortSignal.timeout(3500)});
    return { online: response.ok, data: await response.json() };
  } catch { return {online:false,data:{}}; }
}
export default async function Home() {
  const [api, gateway, readiness] = await Promise.all([
    probe(`${process.env.API_INTERNAL_URL || "http://127.0.0.1:5010"}/health`),
    probe(`${process.env.AI_GATEWAY_URL || "http://127.0.0.1:8011"}/health`),
    probe(`${process.env.API_INTERNAL_URL || "http://127.0.0.1:5010"}/ready`),
  ]);
  const checks = (readiness.data.checks || {}) as Record<string, boolean>;
  const services: {name:string; description:string; state:State}[] = [
    {name:"Core API",description:"Express business service",state:api.online?"Online":"Unavailable"},
    {name:"AI Gateway",description:"FastAPI service • inference not configured",state:gateway.online?"Online":"Unavailable"},
    {name:"PostgreSQL",description:"Tenant database + pgvector",state:checks.database?"Online":"Unavailable"},
    {name:"Redis",description:"Background job infrastructure",state:checks.redis?"Online":"Unavailable"},
  ];
  return <main className="shell">
    <aside><div className="logo"><span>AS</span> AgentSphere</div><div className="nav-heading">WORKSPACE</div><a className="nav-active" href="/">Overview</a><div className="nav-heading">COMING IN LATER PHASES</div>{["Agents","Knowledge","Workflows","Tools","Executions","Usage"].map(item=><div className="nav-disabled" key={item}>{item}</div>)}<div className="aside-note">Development workspace<br/>Phase 1 / 8</div></aside>
    <section className="content"><header><span>Workspace / Overview</span><span className="tag">Local development</span></header>
      <div className="hero"><p className="eyebrow">PLATFORM FOUNDATION</p><h1>Build AI workflows, safely.</h1><p>AgentSphere connects agents, knowledge and tools in one tenant-aware platform. This first release verifies the infrastructure.</p><a href="/" className="refresh">Refresh service status</a></div>
      <div className="section-title"><h2>Service health</h2><span>{services.filter(s=>s.state==="Online").length} of 4 online</span></div>
      <div className="services">{services.map(s=><article key={s.name}><div className="service-top"><h3>{s.name}</h3><span className={s.state==="Online"?"good":"bad"}>{s.state}</span></div><p>{s.description}</p></article>)}</div>
      <div className="notice"><h2>Phase 1 scope</h2><p>Authentication, agent execution, cloud model calls and knowledge retrieval are not enabled yet. No local AI model or API key is required for this phase.</p></div>
    </section></main>;
}
