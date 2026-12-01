import {
  UnsupportedConfigError,
  createDefaultConfig,
  normalizeConfig,
  SCHEMA_VERSION,
} from './config'

describe('normalizeConfig', () => {
  it('migrates the legacy flat file list into a default group', () => {
    const config = normalizeConfig({
      rotate_content: false,
      rotate_content_time: '20',
      imported_content: [
        'C:\\Menus\\lunch.jpg',
        'https://example.com/live-menu',
      ],
    })

    expect(config.schemaVersion).toBe(SCHEMA_VERSION)
    expect(config.rotationMode).toBe('none')
    expect(config.rotateIntervalSeconds).toBe(20)
    expect(config.groups).toHaveLength(1)
    expect(config.groups[0]).toMatchObject({
      id: 'default',
      name: 'Default',
    })
    expect(config.groups[0].content.map((item) => item.kind)).toEqual([
      'image',
      'web',
    ])
    expect(config.groups[0].content.map((item) => item.legacyPath)).toEqual([
      'C:\\Menus\\lunch.jpg',
      'https://example.com/live-menu',
    ])
  })

  it('derives interval mode from legacy rotate_content and supplies schedule defaults', () => {
    const config = normalizeConfig({
      rotate_content: true,
      rotate_content_time: 18,
      imported_content: [],
    })

    expect(config.rotationMode).toBe('interval')
    expect(config.timeBlocks).toEqual({
      repeat: 'None',
      daily: [],
      weekly: {},
      dated: {},
    })
  })

  it('uses stable defaults and clamps the rotation interval to the supported range', () => {
    const defaults = createDefaultConfig()

    expect(defaults).toMatchObject({
      schemaVersion: SCHEMA_VERSION,
      rotationMode: 'interval',
      rotateIntervalSeconds: 15,
    })
    expect(defaults.groups).toEqual([
      expect.objectContaining({ id: 'default', name: 'Default', content: [] }),
    ])
    expect(normalizeConfig({ rotate_content_time: 0 }).rotateIntervalSeconds).toBe(1)
    expect(normalizeConfig({ rotate_content_time: 5000 }).rotateIntervalSeconds).toBe(1800)
  })

  it('preserves normalized groups and schedule assignments', () => {
    const config = normalizeConfig({
      rotation_mode: 'schedule',
      rotate_content_time: '30',
      content_groups: [
        {
          id: 'breakfast',
          name: 'Breakfast',
          content: [{ id: 'item-1', name: 'menu.pdf', kind: 'pdf', mediaId: 'media-1' }],
        },
      ],
      time_blocks: {
        repeat: 'Daily',
        daily: [{ group_id: 'breakfast', start: '08:00', end: '11:00' }],
        weekly: {},
        dated: {},
      },
    })

    expect(config.rotationMode).toBe('schedule')
    expect(config.groups[0].content[0]).toMatchObject({
      id: 'item-1',
      name: 'menu.pdf',
      kind: 'pdf',
      mediaId: 'media-1',
    })
    expect(config.timeBlocks.daily[0]).toMatchObject({
      groupId: 'breakfast',
      start: '08:00',
      end: '11:00',
    })
  })

  it.each(['spin', 'random', 7, null])('rejects unsupported rotation mode %p', (mode) => {
    expect(() => normalizeConfig({ rotation_mode: mode })).toThrow(
      UnsupportedConfigError,
    )
  })

  it('rejects group entries that are not objects', () => {
    expect(() =>
      normalizeConfig({ content_groups: ['not-a-group'] }),
    ).toThrow(UnsupportedConfigError)
  })

  it('rejects non-object configuration values', () => {
    expect(() => normalizeConfig(null)).toThrow(UnsupportedConfigError)
  })
})
