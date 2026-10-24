interface Props {
  title: string
  stage: number
  summary: string
  willHave: string[]
}

export default function ComingSoon({ title, stage, summary, willHave }: Props) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold md:text-4xl">{title}</h1>
      <p className="mt-2 text-mute">{summary}</p>
      <div className="mt-8 rounded-2xl border border-dashed border-line p-6">
        <p className="font-display text-lg font-semibold">Not built yet. Arrives in Stage {stage}.</p>
        <p className="mt-1 text-sm text-mute">This screen will let you:</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px]">
          {willHave.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
