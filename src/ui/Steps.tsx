import type { SceneFile } from '../scenes'

interface Props {
  file: SceneFile
  current: string
  onPick: (id: string) => void
}

export function Steps({ file, current, onPick }: Props) {
  const { min, max } = file.scene.offset.value
  const steps = file.steps.map((step) => {
    const range = step.offset?.value
    const detail = range
      ? range.min === range.max
        ? `Exactly ${range.min} s ahead`
        : `${range.min} ${range.max - range.min === 1 ? 'or' : 'to'} ${range.max} s ahead`
      : step.claims?.length
        ? `“${step.claims[0]!.quote}”`
        : `Dock clock is ${min} to ${max} s ahead`
    return { ...step, detail }
  })
  return (
    <section className="steps" aria-label="Evidence timeline">
      <h2 className="eyebrow">Evidence</h2>
      {steps.map((step) => (
        <button key={step.id} aria-pressed={step.id === current} onClick={() => onPick(step.id)}>
          <b>{step.label.split(' (')[0]}</b>
          <span>{step.detail}</span>
        </button>
      ))}
      <p className="step-detail">{steps.find((step) => step.id === current)?.detail}</p>
    </section>
  )
}
