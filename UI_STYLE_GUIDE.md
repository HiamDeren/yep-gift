# YEP Gift — Product UI Style Guide (Festive Light Theme)

## 1. Visual Direction
**Champagne & Crimson Celebration** — A bright, energetic, joyful light theme built for Year End Party stages, projectors, and mobile devices in brightly lit banquet halls.

## 2. Color Tokens
| Role | Hex / Tailwind | Usage |
| --- | --- | --- |
| Primary Canvas | `#FFFBF4` (Warm Ivory) | App background with soft amber/rose celebration glow |
| Card Surface | `#FFFFFF` (`bg-white`) | Elevated panels, modal sheets, gift cards |
| Primary Border | `#FDE68A` / `#F3E8D6` | Warm gold-tinted borders separating surfaces |
| Primary Brand CTA | `#E11D48` → `#F59E0B` | Spin button, active tabs, festive ribbons |
| Lucky Gold Accent | `#D97706` (`amber-600`) | Gift numbers, badges, progress highlights |
| Assigned Giver Accent | `#059669` (`emerald-600`) | Assigned gift presenter spotlight & confirmation |
| Primary Text | `#1C1917` (`stone-900`) | Headings, participant names |
| Muted Text | `#78716C` (`stone-500`) | Subtitles, metadata, secondary labels |

## 3. Typography
- **UI & Headings**: `Plus Jakarta Sans` (Weights 400–800)
- **Gift Numbers & Counters**: `JetBrains Mono` (`font-mono-num`, tabular numbers)

## 4. Component & Interaction Rules
- **No Organizational Unit**: Participant cards and tables focus strictly on Name, Gift Number(s), and Gift Giver(s).
- **Multi-Gift Badges**:
  - Recipients with multiple gifts show a celebratory counter (`Phần quà #2`, `3 quà`).
  - Givers who prepared multiple gifts show their multi-gift contribution (`Tặng X phần quà`) and are never removed after giving.
- **High-Contrast Stage Spotlight**: Winner reveal uses oversized typography, crisp white card framing, and festive confetti so every table in the room can read immediately.
