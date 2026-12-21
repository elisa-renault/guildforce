import { describe, expect, it } from 'vitest';

import {
  buildBattleNetRealmSlugCandidates,
  buildGuildDiscoveryKey,
  mergeGuildDiscoverySources,
  mergeGuildMasterStatus,
  normalizeRealmKey,
  resolveGuildRealmFields,
  shouldRepairGuildServerDisplay,
  toBattleNetRealmSlug,
  toNormalizedRealmSlug,
  verifiedCharacterRows,
} from '@/lib/guildDiscovery';

describe('guildDiscovery', () => {
  it('distinguishes an unknown guild rank from a confirmed demotion across characters', () => {
    expect(mergeGuildMasterStatus(undefined, 99)).toBeNull();
    expect(mergeGuildMasterStatus(null, 3)).toBeNull();
    expect(mergeGuildMasterStatus(false, 99)).toBeNull();
    expect(mergeGuildMasterStatus(true, 99)).toBe(true);
    expect(mergeGuildMasterStatus(null, 0)).toBe(true);
    expect(mergeGuildMasterStatus(undefined, 3)).toBe(false);
  });

  it('requires every selected character to be saved before removing obsolete IDs', () => {
    const main = { name: 'Ama', realm_slug: 'a', id: 'one' };
    const alt = { ...main, realm_slug: 'b', id: 'two' };
    const old = { ...main, name: 'Former', id: 'old' };
    expect(verifiedCharacterRows([main, alt], [main, old])).toBeNull();
    expect(verifiedCharacterRows([main, alt], [main, main])).toBeNull();
    expect(verifiedCharacterRows([], [main])).toBeNull();
    expect(verifiedCharacterRows([main, alt], [main, alt, old])).toEqual([main, alt]);
  });

  it('treats straight and curly apostrophes as the same realm key', () => {
    expect(normalizeRealmKey("Pozzo dell'Eternità")).toBe(normalizeRealmKey('Pozzo dell’Eternità'));
    expect(toNormalizedRealmSlug("Pozzo dell'Eternità")).toBe('pozzo-delleternita');
  });

  it('stores realm display name separately from the realm slug', () => {
    expect(resolveGuildRealmFields({
      realmName: 'Pozzo dell’Eternità',
      realmSlug: 'pozzo-delleternita',
    })).toEqual({
      realmDisplayName: 'Pozzo dell’Eternità',
      realmSlug: 'pozzo-delleternita',
    });
  });

  it('marks malformed guild server values for repair when only formatting differs', () => {
    expect(shouldRepairGuildServerDisplay('pozzo-delleternita', 'Pozzo dell’Eternità')).toBe(true);
    expect(shouldRepairGuildServerDisplay('Pozzo dell’Eternità', 'Pozzo dell’Eternità')).toBe(false);
  });

  it('merges an app guild row and synced membership even when one side uses a slug-like realm', () => {
    const merged = mergeGuildDiscoverySources({
      appGuilds: [
        {
          id: 'guild-1',
          name: 'Release Spirit',
          server: 'Pozzo Delleternita',
          region: 'eu',
          faction: 'alliance',
          role: 'member',
          owner_id: null,
          memberCount: 42,
          avatar_url: null,
        },
      ],
      syncedMemberships: [
        {
          guild_name: 'Release Spirit',
          guild_realm: 'Pozzo dell’Eternità',
          guild_realm_slug: 'pozzo-delleternita',
          guild_region: 'eu',
          guild_faction: 'ALLIANCE',
        },
      ],
    });

    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      id: 'guild-1',
      server: 'Pozzo dell’Eternità',
      isDetectedOnly: false,
      syncedCharacterCount: 1,
    });
  });

  it('keeps synced guilds visible when no app membership exists', () => {
    const merged = mergeGuildDiscoverySources({
      appGuilds: [],
      syncedMemberships: [
        {
          guild_name: 'Release Spirit',
          guild_realm: 'Pozzo dell’Eternità',
          guild_realm_slug: 'pozzo-delleternita',
          guild_region: 'eu',
          guild_faction: 'ALLIANCE',
        },
      ],
    });

    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({
      id: null,
      isDetectedOnly: true,
      server: 'Pozzo dell’Eternità',
    });
  });

  it('collapses multiple synced characters from the same guild into one discovery entry', () => {
    const merged = mergeGuildDiscoverySources({
      appGuilds: [],
      syncedMemberships: [
        {
          guild_name: 'Release Spirit',
          guild_realm: 'Pozzo dell’Eternità',
          guild_realm_slug: 'pozzo-delleternita',
          guild_region: 'eu',
          guild_faction: 'ALLIANCE',
        },
        {
          guild_name: 'Release Spirit',
          guild_realm: "Pozzo dell'Eternità",
          guild_realm_slug: 'pozzo-delleternita',
          guild_region: 'eu',
          guild_faction: 'ALLIANCE',
        },
      ],
    });

    expect(merged).toHaveLength(1);
    expect(merged[0].syncedCharacterCount).toBe(2);
    expect(
      buildGuildDiscoveryKey({
        region: merged[0].region,
        guildName: merged[0].name,
        realmNameOrSlug: merged[0].server,
      })
    ).toBe(
      buildGuildDiscoveryKey({
        region: 'eu',
        guildName: 'Release Spirit',
        realmNameOrSlug: 'pozzo-delleternita',
      })
    );
  });

  it('preserves accented Blizzard realm slugs for API calls', () => {
    expect(toBattleNetRealmSlug('Pozzo dell\'Eternit\u00E0')).toBe('pozzo-delleternit\u00E0');
    expect(toBattleNetRealmSlug('pozzo-delleternit\u00E0')).toBe('pozzo-delleternit\u00E0');
  });

  it('tries the accented Blizzard slug before the ASCII fallback', () => {
    expect(buildBattleNetRealmSlugCandidates('Pozzo dell\'Eternit\u00E0')).toEqual([
      'pozzo-delleternit\u00E0',
      'pozzo-delleternita',
    ]);
  });
});
