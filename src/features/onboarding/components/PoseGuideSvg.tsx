import type { GenderPreset } from '@/types/database'
import type { ReferencePhotoSlotKey } from '@/hooks/useMannequinStudio'

export interface PoseSlotDefinition {
  key: ReferencePhotoSlotKey
  title: string
  badge: string
  hintMale: string
  hintFemale: string
}

export const REFERENCE_POSE_SLOTS: PoseSlotDefinition[] = [
  {
    key: 'full_front',
    title: 'Full Body Front',
    badge: 'Head to Shoes',
    hintMale: 'Stand straight, arms relaxed 10° from sides, fitted tee & trousers, shoes visible.',
    hintFemale: 'Stand straight, arms slightly off hips, fitted top & bottoms, hair behind shoulders.',
  },
  {
    key: 'full_side',
    title: 'Full Body Side',
    badge: '90° Profile',
    hintMale: 'Turn 90° sideways, natural upright posture, full head-to-shoe profile visible.',
    hintFemale: 'Turn 90° sideways, tie hair back so neck & posture line are unobstructed.',
  },
  {
    key: 'face_front',
    title: 'Face Front',
    badge: 'Eye Level',
    hintMale: 'Neutral expression, camera at eye level, even daylight, no glasses or shadows.',
    hintFemale: 'Neutral expression, hair tucked behind ears, even daylight, no heavy filters.',
  },
  {
    key: 'face_left45',
    title: 'Face 45° Left',
    badge: '3/4 Left',
    hintMale: 'Turn head 45° to your right (camera views left jawline & cheekbone contour).',
    hintFemale: 'Turn head 45° so left cheekbone & jawline are clear; keep hair behind ear.',
  },
  {
    key: 'face_right45',
    title: 'Face 45° Right',
    badge: '3/4 Right',
    hintMale: 'Turn head 45° to your left (camera views right jawline & cheekbone contour).',
    hintFemale: 'Turn head 45° so right cheekbone & jawline are clear; keep hair behind ear.',
  },
]

interface PoseGuideSvgProps {
  slot: ReferencePhotoSlotKey
  gender: GenderPreset
  className?: string
}

/**
 * Editorial architectural pose-guide SVG silhouettes that dynamically switch
 * all 5 poses (`Full Body Front`, `Full Body Side`, `Face Front`, `Face 45° Left`,
 * `Face 45° Right`) between `male` and `female` anatomy, hair, and studio framing.
 */
export function PoseGuideSvg({
  slot,
  gender,
  className = 'h-36 w-auto',
}: PoseGuideSvgProps) {
  if (slot === 'full_front') {
    return (
      <svg
        viewBox="0 0 140 200"
        fill="none"
        className={className}
        aria-label={`${gender === 'male' ? 'Male' : 'Female'} Full Body Front pose guide`}
      >
        {/* Studio framing crosshairs & floor plane */}
        <line
          x1="70"
          y1="10"
          x2="70"
          y2="190"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeDasharray="3 3"
        />
        <line
          x1="24"
          y1="184"
          x2="116"
          y2="184"
          stroke="currentColor"
          strokeOpacity="0.26"
          strokeWidth="1"
        />
        <path
          d="M22 14H14V22M118 14H126V22M22 186H14V178M118 186H126V178"
          stroke="currentColor"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />

        {gender === 'male' ? (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Male short hair & head */}
            <circle cx="70" cy="30" r="10.5" fill="currentColor" fillOpacity="0.07" />
            <path d="M60.5 27C61.5 20.5 65.5 18.5 70 18.5C74.5 18.5 78.5 20.5 79.5 27" />
            {/* Neck & broad structured shoulders */}
            <path d="M66.5 40.5V45.5M73.5 40.5V45.5" />
            <path
              d="M47 51C53 46.5 61 45.5 70 45.5C79 45.5 87 46.5 93 51L99 95L92 96L87 60L85 102H55L53 60L48 96L41 95L47 51Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
            {/* Straight trousers & shoes */}
            <path
              d="M55 102H85L83 172H73L70 120L67 172H57L55 102Z"
              fill="currentColor"
              fillOpacity="0.06"
            />
            <path d="M56 172H67L66 182H53L56 172ZM73 172H84L87 182H74L73 172Z" />
          </g>
        ) : (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Female hair swept behind shoulders & oval head */}
            <path
              d="M59 29C58 37 56 44 54 48M81 29C82 37 84 44 86 48"
              strokeOpacity="0.65"
            />
            <ellipse cx="70" cy="30" rx="9.5" ry="10.5" fill="currentColor" fillOpacity="0.07" />
            <path d="M61 26C63 20.5 67 19.5 70 19.5C73 19.5 77 20.5 79 26" />
            {/* Graceful neck, sloped shoulders, defined waist & hip curve */}
            <path d="M67.2 40.5V46M72.8 40.5V46" />
            <path
              d="M52 51C57 47.5 63.5 46 70 46C76.5 46 83 47.5 88 51L95 94L89.5 95L84 61C82.5 73 80 80 83.5 98H56.5C60 80 57.5 73 56 61L50.5 95L45 94L52 51Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
            {/* High-waist tailored leg & sleek flats */}
            <path
              d="M56.5 98H83.5C86 110 83 138 81 172H72.5L70 118L67.5 172H59C57 138 54 110 56.5 98Z"
              fill="currentColor"
              fillOpacity="0.06"
            />
            <path d="M58.5 172H67.5L66.5 182H56L58.5 172ZM72.5 172H81.5L84 182H73.5L72.5 172Z" />
          </g>
        )}
      </svg>
    )
  }

  if (slot === 'full_side') {
    return (
      <svg
        viewBox="0 0 140 200"
        fill="none"
        className={className}
        aria-label={`${gender === 'male' ? 'Male' : 'Female'} Full Body Side pose guide`}
      >
        {/* Posture plumb line & floor */}
        <line
          x1="70"
          y1="10"
          x2="70"
          y2="190"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeDasharray="3 3"
        />
        <line
          x1="30"
          y1="184"
          x2="110"
          y2="184"
          stroke="currentColor"
          strokeOpacity="0.26"
          strokeWidth="1"
        />
        <path
          d="M92 28H105M101 24L105 28L101 32"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {gender === 'male' ? (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Male side head facing right */}
            <path
              d="M63 22C66 18.5 73 18.5 77 22.5C79 25 80 28 81 30.5L79.5 33.5C79.5 36.5 78 39.5 74.5 40.5L72 45.5H65L65.5 39C62 36 60.5 27.5 63 22Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {/* Upright male side torso & arm */}
            <path
              d="M63 46H74C79 52 80.5 68 79.5 101H61.5C59.5 82 59.5 56 63 46Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
            <path d="M68 53L71 98" strokeOpacity="0.65" />
            {/* Side trouser & sneaker facing right */}
            <path
              d="M62 101H78.5L76.5 172H64L62 101Z"
              fill="currentColor"
              fillOpacity="0.06"
            />
            <path d="M64 172H76.5L85 180.5V182.5H63V172Z" />
          </g>
        ) : (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Female tied-back bun + side profile facing right */}
            <circle cx="56.5" cy="29" r="4.2" fill="currentColor" fillOpacity="0.1" />
            <path
              d="M62.5 22.5C65.5 19 72 19 76 23C78 25.5 79 28 80 30.5L78.5 33.5C78.5 36.5 77 39 73.5 40L71.5 46H65.5L66 39.5C62.5 37 60.5 28 62.5 22.5Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {/* Female contoured side torso */}
            <path
              d="M64 46H72.5C77.5 52 80.5 58 78.5 66C76.5 73 75 79 78 98H62C59.5 85 62.5 76 61.5 65C60.8 57 62 50 64 46Z"
              fill="currentColor"
              fillOpacity="0.08"
            />
            <path d="M68 53L70 96" strokeOpacity="0.65" />
            {/* Female tailored side leg & sleek flat */}
            <path
              d="M62 98H78C79.5 112 76.5 142 75 172H64.5C63.5 142 60.5 114 62 98Z"
              fill="currentColor"
              fillOpacity="0.06"
            />
            <path d="M64.5 172H75L83 180.5V182.5H64V172Z" />
          </g>
        )}
      </svg>
    )
  }

  if (slot === 'face_front') {
    return (
      <svg
        viewBox="0 0 140 160"
        fill="none"
        className={className}
        aria-label={`${gender === 'male' ? 'Male' : 'Female'} Face Front pose guide`}
      >
        {/* Eye-level & vertical symmetry sightlines */}
        <line
          x1="70"
          y1="14"
          x2="70"
          y2="146"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeDasharray="3 3"
        />
        <line
          x1="22"
          y1="72"
          x2="118"
          y2="72"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeDasharray="3 3"
        />
        <ellipse
          cx="70"
          cy="74"
          rx="36"
          ry="46"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeDasharray="4 4"
        />

        {gender === 'male' ? (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Male structured jawline & short cropped hair */}
            <path
              d="M46 64C46 43 55 33 70 33C85 33 94 43 94 64V78C94 92 85 106 70 109C55 106 46 92 46 78V64Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            <path d="M46 58C48 45 57 41 70 41C83 41 92 45 94 58" />
            {/* Ears */}
            <path d="M46 68C42.5 68 42.5 81 46 82M94 68C97.5 68 97.5 81 94 82" />
            {/* Straight brows, eyes, nose & neutral mouth */}
            <path d="M55 66H64M76 66H85" strokeWidth="1.6" />
            <circle cx="59.5" cy="72" r="1.6" fill="currentColor" />
            <circle cx="80.5" cy="72" r="1.6" fill="currentColor" />
            <path d="M70 72V84L67.5 86.5H72.5" strokeOpacity="0.7" />
            <path d="M63.5 95.5H76.5" strokeOpacity="0.8" />
            {/* Neck & crew collar */}
            <path d="M58 106V122M82 106V122" />
            <path d="M34 134C44 125 56 122 70 122C84 122 96 125 106 134" />
          </g>
        ) : (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Female hair tucked cleanly behind ears */}
            <path
              d="M45 62C42 84 40 106 36 122M95 62C98 84 100 106 104 122"
              strokeOpacity="0.6"
            />
            {/* Soft tapered oval face */}
            <path
              d="M47 64C47 43 56 34 70 34C84 34 93 43 93 64C93 85 83 104 70 109C57 104 47 85 47 64Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {/* Center-parted hairline swept behind ears */}
            <path d="M47 61C51 48 61 43 70 39C79 43 89 48 93 61" />
            <path d="M47 69C43.8 69 43.8 80 47 81M93 69C96.2 69 96.2 80 93 81" />
            {/* Soft arched brows, eyes, nose & lips */}
            <path d="M55 66.5C58 64.2 61.5 64.5 64 66M76 66C78.5 64.5 82 64.2 85 66.5" />
            <circle cx="59.5" cy="72" r="1.6" fill="currentColor" />
            <circle cx="80.5" cy="72" r="1.6" fill="currentColor" />
            <path d="M70 72.5V84L68 86" strokeOpacity="0.65" />
            <path d="M64.5 95C67.5 96.8 72.5 96.8 75.5 95" strokeOpacity="0.8" />
            {/* Slender neck & collarbone */}
            <path d="M61 106V123M79 106V123" />
            <path d="M36 135C47 126 58 123 70 123C82 123 93 126 104 135" />
          </g>
        )}
      </svg>
    )
  }

  // Face 45° Left & Face 45° Right (mirrored 3/4 geometry with upright labels)
  const isLeft = slot === 'face_left45'

  return (
    <svg
      viewBox="0 0 140 160"
      fill="none"
      className={className}
      aria-label={`${gender === 'male' ? 'Male' : 'Female'} ${
        isLeft ? 'Face 45° Left' : 'Face 45° Right'
      } pose guide`}
    >
      {/* 45-degree rotation indicator arc */}
      <path
        d={isLeft ? 'M98 22C82 15 58 15 42 22' : 'M42 22C58 15 82 15 98 22'}
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d={isLeft ? 'M47 17L41 22.5L48 25.5' : 'M93 17L99 22.5L92 25.5'}
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <g transform={isLeft ? undefined : 'translate(140, 0) scale(-1, 1)'}>
        {gender === 'male' ? (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Male 3/4 head turned toward viewer-left */}
            <path
              d="M50 56C51 40 62 33 76 34C90 35 98 45 98 64V80C97 94 86 106 67 109C56 108 50 98 48 86L45 78L48 70V56Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {/* Short 3/4 menswear hair contour */}
            <path d="M50 55C54 44 65 41 79 43C88 45 92 52 94 65" />
            {/* Visible ear & strong angular mandible */}
            <path d="M89 69C93.5 68 94 82 88.5 83" />
            <path d="M65 108C76 105 84 96 87 85" strokeOpacity="0.7" />
            {/* 3/4 Brows, eyes, nose bridge & mouth */}
            <path d="M49 65H55M64 65.5H75" />
            <circle cx="52.5" cy="71.5" r="1.5" fill="currentColor" />
            <circle cx="69" cy="72" r="1.6" fill="currentColor" />
            <path d="M57 71L52 83.5L57.5 85.5" strokeOpacity="0.75" />
            <path d="M55 95H65.5" strokeOpacity="0.8" />
            {/* Neck & shoulder line */}
            <path d="M62 108V123M85 101V122" />
            <path d="M38 135C49 126 61 123 75 123C88 123 99 126 108 134" />
          </g>
        ) : (
          <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Female low bun / swept-back hair keeping ear & jawline 100% clear */}
            <circle cx="101" cy="72" r="6" fill="currentColor" fillOpacity="0.09" />
            <path
              d="M51 57C52 41 63 34 76 35C89 36 97 46 97 65C97 84 86 104 66 109C56 107 50 97 48.5 85L46 78L49 70L51 57Z"
              fill="currentColor"
              fillOpacity="0.07"
            />
            {/* Swept hairline tucked behind visible ear */}
            <path d="M51 55C57 44 69 41 87 54C91 58 93 62 93 67" />
            <path d="M87.5 69.5C91.5 69 92 81 87 82" />
            {/* Soft jawline sightline */}
            <path d="M65 108C75 104 82 95 85.5 84" strokeOpacity="0.65" />
            {/* Arched 3/4 brows, eyes, delicate nose & lips */}
            <path d="M49.5 65.5C51.5 64 54 64 56 65.2M64 65.5C67.5 63.8 72 64 75.5 66" />
            <circle cx="53" cy="71.5" r="1.5" fill="currentColor" />
            <circle cx="69" cy="72" r="1.6" fill="currentColor" />
            <path d="M57.5 71.5L53 83.5L57.5 85" strokeOpacity="0.7" />
            <path d="M55.5 94.8C58.5 96.3 62.5 96.3 65 94.8" strokeOpacity="0.8" />
            {/* Graceful neck & clavicle */}
            <path d="M64 108V124M82 103V123" />
            <path d="M40 135C51 126 62 123.5 74 123.5C86 123.5 96 126.5 106 134" />
          </g>
        )}
      </g>
    </svg>
  )
}
