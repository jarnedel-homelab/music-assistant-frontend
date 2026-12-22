import { ALBUM_GROUPS, albumDetailRouteName } from "@/helpers/album_groups";
import type { Album } from "@/plugins/api/interfaces";
import { onScopeDispose, watch, type Ref } from "vue";
import { useRoute, useRouter, type RouteLocationNormalized } from "vue-router";

const ALBUM_DETAIL_ROUTES = Object.values(ALBUM_GROUPS).map(
  ({ detailRoute }) => detailRoute,
);

/**
 * Keeps an album's page under the library page the album is on, so the
 * navigation shows where the user is. A link that does not know the album type
 * opens an EP or single as a plain album; once the album is loaded its address
 * is replaced by the one it belongs to.
 *
 * @param album - The album on the page, undefined while it loads.
 */
export function useAlbumGroupRoute(album: Ref<Album | undefined>): void {
  const route = useRoute();
  const router = useRouter();

  // the navigation under way, which a replace would cancel
  let pending: RouteLocationNormalized | undefined;
  const stopBefore = router.beforeEach((to) => {
    pending = to;
  });
  const stopAfter = router.afterEach((to) => {
    if (pending === to) pending = undefined;
  });
  onScopeDispose(() => {
    stopBefore();
    stopAfter();
  });

  watch(album, (loaded) => {
    if (!loaded || pending) return;
    const current = route.name?.toString() ?? "";
    const name = albumDetailRouteName(loaded);
    if (name === current || !ALBUM_DETAIL_ROUTES.includes(current)) return;
    router.replace({
      name,
      params: route.params,
      query: route.query,
      hash: route.hash,
    });
  });
}
