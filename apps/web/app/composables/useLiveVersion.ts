import { isNewerVersion } from "~/utils/feedback";

/**
 * The version the SERVER is running, as the header's health poll last heard
 * it, beside the version this open page was built from. A tab left open over
 * a deploy is the only case where the two differ. Nothing reloads by itself.
 */
export function useLiveVersion() {
  const liveVersion = useState<string>("live-version", () => "");
  const config = useRuntimeConfig();
  const updateReady = computed(() => isNewerVersion(liveVersion.value, config.public.appVersion));
  return { liveVersion, updateReady };
}
