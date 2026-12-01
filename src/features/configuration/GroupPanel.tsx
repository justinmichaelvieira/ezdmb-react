import { useState } from 'react'
import { useAppConfig } from '../../app/useAppController'
import type { AppConfig, ContentGroup } from '../../domain/config'

function newGroupId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `group-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function removeScheduleGroup(config: AppConfig, groupId: string): AppConfig['timeBlocks'] {
  const clean = (blocks: AppConfig['timeBlocks']['daily']) => blocks.filter((block) => block.groupId !== groupId)
  return {
    ...config.timeBlocks,
    daily: clean(config.timeBlocks.daily),
    weekly: Object.fromEntries(Object.entries(config.timeBlocks.weekly).map(([day, blocks]) => [day, clean(blocks)])),
    dated: Object.fromEntries(Object.entries(config.timeBlocks.dated).map(([date, blocks]) => [date, clean(blocks)])),
  }
}

export function GroupPanel() {
  const { config, selectedGroupId, selectGroup, updateConfig } = useAppConfig()
  const [newName, setNewName] = useState('')

  const addGroup = () => {
    const name = newName.trim()
    if (!name) return
    const group: ContentGroup = { id: newGroupId(), name, content: [] }
    setNewName('')
    selectGroup(group.id)
    void updateConfig((current) => ({ ...current, groups: [...current.groups, group] }))
  }

  const renameGroup = (groupId: string, name: string) => {
    if (!name.trim()) return
    void updateConfig((current) => ({
      ...current,
      groups: current.groups.map((group) => group.id === groupId ? { ...group, name: name.trim() } : group),
    }))
  }

  const deleteGroup = (groupId: string) => {
    if (config.groups.length <= 1) return
    const remaining = config.groups.filter((group) => group.id !== groupId)
    if (selectedGroupId === groupId) selectGroup(remaining[0].id)
    void updateConfig((current) => ({
      ...current,
      groups: current.groups.filter((group) => group.id !== groupId),
      timeBlocks: removeScheduleGroup(current, groupId),
    }))
  }

  return (
    <section className="panel group-panel" aria-labelledby="groups-heading">
      <span className="eyebrow">Groups</span>
      <h2 id="groups-heading">Organize content sets</h2>
      <div className="add-group-row">
        <label className="field">
          <span>New group name</span>
          <input value={newName} onChange={(event) => setNewName(event.target.value)} />
        </label>
        <button className="button button--primary" type="button" onClick={addGroup}>Add group</button>
      </div>
      <div className="group-list">
        {config.groups.map((group) => (
          <div className="group-row" key={group.id}>
            <input
              aria-label={`Rename ${group.name}`}
              value={group.name}
              onChange={(event) => renameGroup(group.id, event.target.value)}
            />
            <span>{group.content.length} item{group.content.length === 1 ? '' : 's'}</span>
            <button
              type="button"
              aria-label={`Delete ${group.name}`}
              disabled={config.groups.length <= 1}
              onClick={() => deleteGroup(group.id)}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
