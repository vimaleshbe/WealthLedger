import AssetView from "./AssetView";
import ErrorState from "../components/ErrorState";
import PageLoader from "../components/PageLoader";
import { useCashSummary } from "../api/cash";

export default function Cash() {
  const { data, error, refetch } = useCashSummary();

  if (error) return <ErrorState onRetry={refetch} />;
  if (!data) return <PageLoader />;

  return <AssetView assetId={data.asset_id} />;
}
