import { MODULE_CHOICES, type ModuleChoice } from './newProjectSteps'
import './ModuleChoiceGroup.css'

type ModuleChoiceGroupProps = {
  /** Radyo düğmelerinin ortak adı. Tarayıcı aynı adlı radyoları tek grup sayar (ok tuşları bu grupta gezer). */
  name: string
  /** Grubun adı olarak okunacak elemanın id'si (adımın sorusu). */
  labelledBy: string
  /** Seçili seçenek; henüz seçim yapılmadıysa undefined. */
  value: ModuleChoice | undefined
  onChange: (choice: ModuleChoice) => void
}

/**
 * Modül sorusunun üç seçeneği (Evet / Hayır / CoDevO benim yerime karar ver), büyük kartlar halinde.
 *
 * Her kart gerçek bir radyo düğmesidir: klavyede ok tuşları seçimi değiştirir, ekran okuyucu grubu tanır.
 * Radyo düğmesi görünmez (cv-sr-only); görünen kart yanındaki span'dir ve görünümünü
 * radyonun durumundan alır (bkz. ModuleChoiceGroup.css).
 */
export default function ModuleChoiceGroup({ name, labelledBy, value, onChange }: ModuleChoiceGroupProps) {
  return (
    <div className="cv-np-choices" role="radiogroup" aria-labelledby={labelledBy}>
      {MODULE_CHOICES.map((choice, index) => {
        // Adım açılınca seçili kart odaklanır; henüz seçim yoksa ilk kart.
        const autoFocus = value === undefined ? index === 0 : choice.value === value

        return (
          <label key={choice.value} className="cv-np-choice">
            <input
              className="cv-sr-only"
              type="radio"
              name={name}
              value={choice.value}
              checked={choice.value === value}
              autoFocus={autoFocus}
              onChange={() => onChange(choice.value)}
            />
            <span className="cv-np-choice-box">
              <span className="cv-np-choice-mark" aria-hidden="true" />
              {choice.label}
            </span>
          </label>
        )
      })}
    </div>
  )
}
