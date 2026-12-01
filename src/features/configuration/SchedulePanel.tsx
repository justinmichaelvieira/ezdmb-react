import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppConfig } from '../../app/useAppController'
import type { RepeatMode, TimeBlock } from '../../domain/config'
import { isValidBlock, timeToSlot } from '../../domain/schedule'

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
const SLOTS = Array.from({ length: 48 }, (_, index) => index)

function timeAt(slot: number): string {
  const hours = String(Math.floor(slot / 2)).padStart(2, '0')
  const minutes = slot % 2 === 0 ? '00' : '30'
  return `${hours}:${minutes}`
}

function todayKey(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function assignmentsFromBlocks(blocks: TimeBlock[]): Array<string | undefined> {
  const assignments: Array<string | undefined> = Array.from({ length: 48 })
  for (const block of blocks) {
    if (!isValidBlock(block)) continue
    const start = timeToSlot(block.start)
    const end = timeToSlot(block.end)
    for (let slot = start; slot < end; slot += 1) assignments[slot] = block.groupId
  }
  return assignments
}

function blocksFromAssignments(assignments: Array<string | undefined>): TimeBlock[] {
  const blocks: TimeBlock[] = []
  let slot = 0
  while (slot < assignments.length) {
    const groupId = assignments[slot]
    if (!groupId) {
      slot += 1
      continue
    }
    const start = slot
    while (slot < assignments.length && assignments[slot] === groupId) slot += 1
    blocks.push({
      id: `block-${start}-${groupId}`,
      groupId,
      start: timeAt(start),
      end: slot === 48 ? '24:00' : timeAt(slot),
    })
  }
  return blocks
}

export function SchedulePanel() {
  const { config, updateConfig } = useAppConfig()
  const [day, setDay] = useState<(typeof WEEKDAYS)[number]>('Monday')
  const [date, setDate] = useState(todayKey)
  const [selectedGroup, setSelectedGroup] = useState(config.groups[0]?.id ?? '')
  const selectedGroupId = config.groups.some((group) => group.id === selectedGroup)
    ? selectedGroup
    : config.groups[0]?.id ?? ''
  const selectedGroupName = config.groups.find((group) => group.id === selectedGroupId)?.name ?? 'Group'
  const repeat = config.timeBlocks.repeat

  const activeBlocks = useMemo(() => {
    if (repeat === 'Daily') return config.timeBlocks.daily
    if (repeat === 'Weekly') return config.timeBlocks.weekly[day] ?? []
    return config.timeBlocks.dated[date] ?? []
  }, [config.timeBlocks, date, day, repeat])
  const assignments = useMemo(() => assignmentsFromBlocks(activeBlocks), [activeBlocks])
  const assignmentsRef = useRef(assignments)

  useEffect(() => {
    assignmentsRef.current = assignments
  }, [assignments])

  const updateRepeat = (nextRepeat: RepeatMode) => {
    void updateConfig((current) => ({
      ...current,
      rotationMode: 'schedule',
      timeBlocks: { ...current.timeBlocks, repeat: nextRepeat },
    }))
  }

  const toggleSlot = (slot: number) => {
    const nextAssignments = [...assignmentsRef.current]
    nextAssignments[slot] = nextAssignments[slot] === selectedGroupId ? undefined : selectedGroupId
    assignmentsRef.current = nextAssignments
    const nextBlocks = blocksFromAssignments(nextAssignments)

    void updateConfig((current) => {
      const timeBlocks = { ...current.timeBlocks }
      if (repeat === 'Daily') timeBlocks.daily = nextBlocks
      if (repeat === 'Weekly') timeBlocks.weekly = { ...current.timeBlocks.weekly, [day]: nextBlocks }
      if (repeat === 'None') timeBlocks.dated = { ...current.timeBlocks.dated, [date]: nextBlocks }
      return { ...current, rotationMode: 'schedule', timeBlocks }
    })
  }

  return (
    <section className="panel schedule-panel" aria-labelledby="schedule-heading">
      <div className="panel__heading">
        <div><span className="eyebrow">Schedule</span><h2 id="schedule-heading">Assign groups to time blocks</h2></div>
      </div>
      <div className="schedule-controls">
        <label className="field"><span>Schedule repeat</span>
          <select value={repeat} onChange={(event) => updateRepeat(event.target.value as RepeatMode)}>
            <option value="Daily">Daily</option>
            <option value="Weekly">Weekly</option>
            <option value="None">Dated</option>
          </select>
        </label>
        {repeat === 'Weekly' ? (
          <label className="field"><span>Schedule day</span>
            <select value={day} onChange={(event) => setDay(event.target.value as typeof day)}>
              {WEEKDAYS.map((weekday) => <option key={weekday}>{weekday}</option>)}
            </select>
          </label>
        ) : null}
        {repeat === 'None' ? (
          <label className="field"><span>Schedule date</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        ) : null}
        <label className="field"><span>Schedule group</span>
          <select value={selectedGroupId} onChange={(event) => setSelectedGroup(event.target.value)}>
            {config.groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
        </label>
      </div>
      <p className="schedule-help">Click a 30-minute cell to assign or remove {selectedGroupName}. Ranges ending at midnight stop at 24:00; cross-midnight schedules use separate dates.</p>
      <div className="schedule-grid">
        {SLOTS.map((slot) => {
          const group = config.groups.find((candidate) => candidate.id === assignments[slot])
          return (
            <button
              key={slot}
              type="button"
              className={group ? 'schedule-slot schedule-slot--assigned' : 'schedule-slot'}
              aria-label={`Assign ${selectedGroupName} at ${timeAt(slot)}`}
              aria-pressed={Boolean(group)}
              title={`${timeAt(slot)} – ${timeAt(slot + 1)}${group ? `: ${group.name}` : ''}`}
              onClick={() => toggleSlot(slot)}
            >
              <time>{timeAt(slot)}</time>
              <span>{group?.name ?? 'Open'}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
