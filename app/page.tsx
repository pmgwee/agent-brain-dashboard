import { Shell } from "@/components/layout/shell";
import { PageHeader } from "@/components/ui/page-header";
import { Reveal } from "@/components/ui/reveal";
import { DashboardHeader } from "@/features/dashboard/dashboard-header";
import { ServiceHealthPanel } from "@/features/service-health/service-health-panel";
import { DeploymentPanel } from "@/features/deployment/deployment-panel";
import { StoragePanel } from "@/features/storage/storage-panel";
import { ProjectsPanel } from "@/features/projects/projects-panel";
import { ContextDeliveryPanel } from "@/features/token-baseline/token-baseline-panel";
import { ProductionTokenTrendPanel } from "@/features/token-savings/production-token-trend";
import { TokenSavingsPanel } from "@/features/token-savings/token-savings-panel";
import { CoordinationPanel } from "@/features/coordination/coordination-panel";
import { ConfigPanel } from "@/features/config/config-panel";
import { ReplayPanel } from "@/features/replay/replay-panel";
import { RetrievalPanel } from "@/features/retrieval/retrieval-panel";
import { SessionLifecyclePanel } from "@/features/session-lifecycle/session-lifecycle-panel";

export default function DashboardPage() {
  return (
    <Shell>
      <div className="space-y-6">
        <section id="top" className="scroll-mt-20 space-y-6">
          <Reveal>
            <PageHeader
              title="Brain dashboard"
              description="Health, storage, providers, and delivery monitoring for the secondary brain."
            />
          </Reveal>
          <Reveal delay={0.05}>
            <DashboardHeader />
          </Reveal>
        </section>

        <Reveal>
          <section id="service" className="scroll-mt-20">
            <ServiceHealthPanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="deployment" className="scroll-mt-20">
            <DeploymentPanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="storage" className="scroll-mt-20">
            <StoragePanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="projects" className="scroll-mt-20">
            <ProjectsPanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="sessions" className="scroll-mt-20">
            <SessionLifecyclePanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="retrieval" className="scroll-mt-20">
            <RetrievalPanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="replay" className="scroll-mt-20">
            <ReplayPanel />
          </section>
        </Reveal>

        <Reveal>
          <section id="tokens" className="scroll-mt-20">
            <div className="space-y-6">
              <TokenSavingsPanel />
              <ProductionTokenTrendPanel />
              <ContextDeliveryPanel />
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section id="config" className="scroll-mt-20">
            <ConfigPanel />
          </section>
        </Reveal>

        <Reveal>
          <CoordinationPanel />
        </Reveal>
      </div>
    </Shell>
  );
}
