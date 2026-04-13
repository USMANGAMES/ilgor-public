import { motion } from 'framer-motion'
import { Loader2, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextAreaField, TextField } from '@/components/ui/TextField'
import { useAppLocale } from '@/context/AppLocale'
import type { EducationRow, ExperienceRow, UserProfile } from '@/types/profile'
import {
  mergeAiProfile,
  profileFromStoredJson,
  profileToStoredJson,
} from '@/types/profile'

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <Card className="!p-5">
      <h2 className="mb-4 text-base font-semibold text-slate-900">{title}</h2>
      <div className="space-y-4">{children}</div>
    </Card>
  )
}

export function ProfileEditor({ initial }: { initial: UserProfile }) {
  const { t } = useAppLocale()
  const tp = t.profile
  const [p, setP] = useState<UserProfile>(initial)
  const [status, setStatus] = useState<string | null>(null)
  const [aiText, setAiText] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiErr, setAiErr] = useState<string | null>(null)
  const [skillsLine, setSkillsLine] = useState(initial.skills.join(', '))

  const syncSkillsToProfile = (line: string) => {
    const skills = line
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean)
    setP((prev) => ({ ...prev, skills }))
  }

  async function save() {
    setStatus(null)
    syncSkillsToProfile(skillsLine)
    try {
      const json = profileToStoredJson({
        ...p,
        skills: skillsLine
          .split(/[,;]/)
          .map((s) => s.trim())
          .filter(Boolean),
      })
      await window.jobbot.saveProfile(json)
      setStatus(tp.saved)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : tp.saveError)
    }
  }

  async function runAi() {
    const raw = aiText.trim()
    if (!raw) {
      setAiErr(tp.aiErrEmpty)
      return
    }
    setAiBusy(true)
    setAiErr(null)
    setStatus(null)
    try {
      const rawProfile = await window.jobbot.parseProfileText(raw)
      const parsed = profileFromStoredJson(JSON.stringify(rawProfile))
      const merged = mergeAiProfile(p, parsed)
      setP(merged)
      setSkillsLine(merged.skills.join(', '))
      setStatus(tp.aiMerged)
    } catch (e) {
      const msg = e instanceof Error ? e.message : tp.aiErrGeneric
      setAiErr(msg)
    } finally {
      setAiBusy(false)
    }
  }

  function setExp(i: number, patch: Partial<ExperienceRow>) {
    setP((prev) => {
      const experience = [...prev.experience]
      experience[i] = { ...experience[i], ...patch }
      return { ...prev, experience }
    })
  }

  function addExp() {
    setP((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        { company: '', role: '', start: '', end: '', summary: '' },
      ],
    }))
  }

  function removeExp(i: number) {
    setP((prev) => ({
      ...prev,
      experience: prev.experience.filter((_, j) => j !== i),
    }))
  }

  function setEdu(i: number, patch: Partial<EducationRow>) {
    setP((prev) => {
      const education = [...prev.education]
      education[i] = { ...education[i], ...patch }
      return { ...prev, education }
    })
  }

  function addEdu() {
    setP((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        { school: '', degree: '', field: '', start: '', end: '' },
      ],
    }))
  }

  function removeEdu(i: number) {
    setP((prev) => ({
      ...prev,
      education: prev.education.filter((_, j) => j !== i),
    }))
  }

  return (
    <div className="space-y-6">
      <Card className="border-blue-100 bg-gradient-to-br from-blue-50/90 to-white/70 !p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <Sparkles className="h-5 w-5 text-blue-600" />
              <h2 className="font-semibold">{tp.aiTitle}</h2>
            </div>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              {tp.aiBody}
            </p>
          </div>
        </div>
        <TextAreaField
          label={tp.aiTextLabel}
          hint={tp.aiTextHint}
          id="ai-raw"
          rows={6}
          value={aiText}
          onChange={(e) => setAiText(e.target.value)}
          placeholder={tp.aiTextPlaceholder}
          className="mt-4"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={aiBusy || !aiText.trim()}
            onClick={() => void runAi()}
          >
            {aiBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {tp.aiBusy}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {tp.aiButton}
              </>
            )}
          </Button>
        </div>
        {aiErr && (
          <p
            className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {aiErr}
          </p>
        )}
      </Card>

      <Section title={tp.sectionPersonal}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={tp.fullName}
            id="fullName"
            value={p.fullName}
            onChange={(e) => setP({ ...p, fullName: e.target.value })}
            placeholder={tp.fullNamePh}
          />
          <TextField
            label={tp.phone}
            id="phone"
            value={p.phone}
            onChange={(e) => setP({ ...p, phone: e.target.value })}
            placeholder={tp.phonePh}
          />
          <TextField
            label={tp.headline}
            id="headline"
            value={p.headline}
            onChange={(e) => setP({ ...p, headline: e.target.value })}
            placeholder={tp.headlinePh}
          />
          <TextField
            label={tp.location}
            id="location"
            className="sm:col-span-2"
            value={p.location}
            onChange={(e) => setP({ ...p, location: e.target.value })}
            placeholder={tp.locationPh}
          />
        </div>
        <TextAreaField
          label={tp.summary}
          id="summary"
          rows={4}
          value={p.summary}
          onChange={(e) => setP({ ...p, summary: e.target.value })}
          placeholder={tp.summaryPh}
        />
      </Section>

      <Section title={tp.sectionSkills}>
        <TextField
          label={tp.skills}
          id="skills"
          hint={tp.skillsHint}
          value={skillsLine}
          onChange={(e) => {
            setSkillsLine(e.target.value)
            syncSkillsToProfile(e.target.value)
          }}
          placeholder={tp.skillsPh}
        />
      </Section>

      <Section title={tp.sectionExperience}>
        {p.experience.map((row, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-white/80 bg-white/70 p-4"
          >
            <div className="mb-3 flex justify-end">
              {p.experience.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeExp(i)}
                  className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {tp.remove}
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label={tp.company}
                id={`c-${i}`}
                value={row.company}
                onChange={(e) => setExp(i, { company: e.target.value })}
              />
              <TextField
                label={tp.role}
                id={`r-${i}`}
                value={row.role}
                onChange={(e) => setExp(i, { role: e.target.value })}
              />
              <TextField
                label={tp.periodStart}
                id={`s-${i}`}
                value={row.start}
                onChange={(e) => setExp(i, { start: e.target.value })}
                placeholder={tp.periodStartPh}
              />
              <TextField
                label={tp.periodEnd}
                id={`e-${i}`}
                value={row.end}
                onChange={(e) => setExp(i, { end: e.target.value })}
                placeholder={tp.periodEndPh}
              />
            </div>
            <TextAreaField
              label={tp.expSummary}
              id={`sum-${i}`}
              className="mt-3"
              rows={3}
              value={row.summary}
              onChange={(e) => setExp(i, { summary: e.target.value })}
            />
          </motion.div>
        ))}
        <Button type="button" variant="secondary" onClick={addExp}>
          <Plus className="h-4 w-4" />
          {tp.addExperience}
        </Button>
      </Section>

      <Section title={tp.sectionEducation}>
        {p.education.map((row, i) => (
          <div
            key={i}
            className="rounded-2xl border border-white/80 bg-white/70 p-4"
          >
            <div className="mb-3 flex justify-end">
              {p.education.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeEdu(i)}
                  className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {tp.remove}
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label={tp.school}
                id={`sch-${i}`}
                value={row.school}
                onChange={(e) => setEdu(i, { school: e.target.value })}
              />
              <TextField
                label={tp.degree}
                id={`deg-${i}`}
                value={row.degree}
                onChange={(e) => setEdu(i, { degree: e.target.value })}
                placeholder={tp.degreePh}
              />
              <TextField
                label={tp.field}
                id={`fld-${i}`}
                className="sm:col-span-2"
                value={row.field}
                onChange={(e) => setEdu(i, { field: e.target.value })}
              />
              <TextField
                label={tp.periodStart}
                id={`es-${i}`}
                value={row.start}
                onChange={(e) => setEdu(i, { start: e.target.value })}
              />
              <TextField
                label={tp.periodEnd}
                id={`ee-${i}`}
                value={row.end}
                onChange={(e) => setEdu(i, { end: e.target.value })}
              />
            </div>
          </div>
        ))}
        <Button type="button" variant="secondary" onClick={addEdu}>
          <Plus className="h-4 w-4" />
          {tp.addEducation}
        </Button>
      </Section>

      <Section title={tp.sectionLinks}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={tp.linkedin}
            id="li"
            value={p.links.linkedin}
            onChange={(e) =>
              setP({
                ...p,
                links: { ...p.links, linkedin: e.target.value },
              })
            }
            placeholder={tp.linkPh}
          />
          <TextField
            label={tp.github}
            id="gh"
            value={p.links.github}
            onChange={(e) =>
              setP({
                ...p,
                links: { ...p.links, github: e.target.value },
              })
            }
            placeholder={tp.linkPh}
          />
        </div>
      </Section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => void save()} className="!px-6">
          {tp.save}
        </Button>
        {status && (
          <span className="text-sm text-blue-600" role="status">
            {status}
          </span>
        )}
      </div>
    </div>
  )
}
