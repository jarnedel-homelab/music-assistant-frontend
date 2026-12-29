<template>
  <!-- keyed: the router reuses this view when going from one page to another -->
  <ItemsListing
    :key="albumGroup.listingPath"
    fill-height
    itemtype="albums"
    :path="albumGroup.listingPath"
    :show-provider="false"
    :show-favorites-only-filter="true"
    :load-paged-data="loadItems"
    :load-letter-index="loadLetterIndex"
    :sort-listing="ListingType.LIBRARY_ALBUMS"
    library-toolbar
    :update-available="updateAvailable"
    :title="$t(albumGroup.titleKey)"
    :allow-key-hooks="true"
    :show-search-button="true"
    :show-genre-filter="true"
    :icon="pageIcon"
    :restore-state="true"
    :total="total"
    :show-album-type-filter="albumGroup.types.length > 1"
    :album-type-filter-options="[...albumGroup.types]"
    :show-provider-filter="true"
  >
    <!-- its hide button takes the albums page out of the menu, so only there -->
    <template v-if="group === 'albums'" #empty>
      <LibraryEmptyState :media-type="MediaType.ALBUM" />
    </template>
  </ItemsListing>
</template>

<script setup lang="ts">
import ItemsListing, { LoadDataParams } from "@/components/ItemsListing.vue";
import LibraryEmptyState from "@/components/LibraryEmptyState.vue";
import { onLibrarySyncCompleted } from "@/composables/useLibrarySync";
import { useListingTotal } from "@/composables/useListingTotal";
import {
  ALBUM_GROUPS,
  requestedAlbumTypes,
  type AlbumGroupId,
} from "@/helpers/album_groups";
import api from "@/plugins/api";
import {
  EventMessage,
  EventType,
  ListingType,
  MediaType,
} from "@/plugins/api/interfaces";
import { Disc, Disc2, Disc3 } from "@lucide/vue";
import { computed, onBeforeUnmount, onMounted, ref, type Component } from "vue";

defineOptions({
  name: "Albums",
});

interface Props {
  // the part of the albums this page lists
  group?: AlbumGroupId;
}

const props = withDefaults(defineProps<Props>(), {
  group: "albums",
});

const PAGE_ICONS: Record<AlbumGroupId, Component> = {
  albums: Disc3,
  eps: Disc2,
  singles: Disc,
};

const albumGroup = computed(() => ALBUM_GROUPS[props.group]);
const pageIcon = computed(() => PAGE_ICONS[props.group]);

const updateAvailable = ref<boolean>(false);
const { total, setTotal, loadTotal } = useListingTotal();

onMounted(() => {
  // signal if/when items get added within this library
  const unsub = api.subscribe(
    EventType.MEDIA_ITEM_ADDED,
    (evt: EventMessage) => {
      // signal user that there might be updated info available for this item
      if (evt.object_id?.startsWith("library://album")) {
        updateAvailable.value = true;
      }
    },
  );
  onBeforeUnmount(unsub);
  // per-item add events are suppressed during provider library syncs; also
  // refresh when a sync covering this media type finishes
  const unsubSync = onLibrarySyncCompleted(MediaType.ALBUM, () => {
    updateAvailable.value = true;
  });
  onBeforeUnmount(unsubSync);
});

const loadItems = async function (params: LoadDataParams) {
  updateAvailable.value = false;
  // the count only changes with the filters, and those start over from the
  // first page: the pages after it keep the count they have
  if (!params.offset) setTotals(params);
  return await api.getLibraryAlbums(
    params.favoritesOnly || undefined,
    params.search,
    params.limit,
    params.offset,
    params.sortField,
    params.sortDirection,
    requestedAlbumTypes(albumGroup.value, params.albumType),
    params.provider && params.provider.length > 0 ? params.provider : undefined,
    params.genreIds,
    params.randomSeed,
    albumGroup.value.standaloneOnly,
  );
};

const loadLetterIndex = function (params: LoadDataParams) {
  return api.getLibraryLetterIndex("albums", {
    favorite: params.favoritesOnly || undefined,
    search: params.search,
    sort_field: params.sortField,
    sort_direction: params.sortDirection,
    album_types: requestedAlbumTypes(albumGroup.value, params.albumType),
    ...(albumGroup.value.standaloneOnly ? { standalone_only: true } : {}),
    provider: params.provider?.length ? params.provider : undefined,
    genre: params.genreIds,
  });
};

const setTotals = async function (params: LoadDataParams) {
  // When provider filter is active, we can't get accurate count from the count endpoint
  // The total will be determined by the actual results returned
  if (params.provider && params.provider.length > 0) {
    setTotal(undefined);
    return;
  }
  await loadTotal(
    api.getLibraryAlbumsCount(
      params.favoritesOnly || undefined,
      requestedAlbumTypes(albumGroup.value, params.albumType),
      albumGroup.value.standaloneOnly,
    ),
  );
};
</script>
