# Python Requests to Async Converter - Design Guidelines

## Design Approach: Reference-Based (Productivity Tools)
Drawing inspiration from **Notion, Linear, and VS Code** for their clean, developer-focused interfaces that prioritize functionality and code readability.

## Core Design Elements

### Color Palette
**Dark Mode Primary:**
- Background: 220 15% 8%
- Surface: 220 15% 12%
- Border: 220 15% 18%
- Text Primary: 220 15% 95%
- Text Secondary: 220 10% 70%

**Brand Colors:**
- Primary: 210 100% 65% (Python blue inspiration)
- Success: 142 76% 60% (conversion success)
- Warning: 38 92% 65% (syntax highlighting)

### Typography
- **Primary:** Inter (Google Fonts) - UI text
- **Code:** JetBrains Mono (Google Fonts) - code blocks
- Sizes: text-sm, text-base, text-lg, text-xl for hierarchy

### Layout System
Consistent Tailwind spacing: **2, 4, 6, 8, 12, 16** units
- Tight spacing: p-2, m-2
- Standard: p-4, m-4, gap-4
- Generous: p-8, m-8, gap-8

### Component Library

**Core Layout:**
- Header with logo and navigation
- Main workspace with side-by-side code comparison
- Upload zone with drag-and-drop functionality
- Status indicators and progress feedback

**Code Components:**
- Syntax-highlighted editor panes
- Line-by-line diff highlighting
- Collapsible sections for large files
- Copy-to-clipboard functionality

**Form Elements:**
- File upload with progress indicators
- Download buttons with conversion status
- Settings toggles for conversion options

## Key Design Principles

1. **Code-First Experience:** Large, readable code blocks with proper syntax highlighting
2. **Clear Visual Hierarchy:** Before/after comparison clearly distinguished
3. **Minimal Distractions:** Clean interface that keeps focus on code transformation
4. **Developer Ergonomics:** Familiar patterns from popular development tools
5. **Immediate Feedback:** Real-time conversion status and error handling

## Layout Structure

**Single Page Application:**
- Header (logo, minimal nav)
- Upload Section (drag-drop zone)
- Conversion Workspace (split-screen: original vs converted)
- Download/Export Section
- Footer (minimal)

**Visual Focus:** Maximum viewport space dedicated to code comparison, with conversion controls elegantly integrated without cluttering the interface.