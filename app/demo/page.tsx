import { MarketingShell } from "@/components/marketing-shell";
import { ProductDemoReel } from "@/components/product-demo-reel";

export default function DemoPage() {
  return (
    <MarketingShell contentClassName="animate-fade-up">
      <ProductDemoReel />
    </MarketingShell>
  );
}
