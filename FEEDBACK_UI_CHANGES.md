# Feedback Prompting UI Changes

This document describes the UI changes implemented for the feedback prompting feature.

## Overview
The feedback system has been enhanced to be more proactive, actively prompting users for feedback at strategic points in their journey.

## UI Changes

### 1. Quest Detail Panel - Feedback Always Visible
**Location:** Top of Quest Detail Panel  
**Change:** Feedback is now always shown at the top of the quest panel, not just when the quest is completed.

**Before:**
- Feedback section only appeared after quest completion
- Text: "How was this quest?"
- Located at the bottom of the quest panel

**After:**
- Feedback section always visible at the top of quest panel
- Text changes based on quest status:
  - Active quest: "How is this quest?"
  - Completed quest: "How was this quest?"
- Located immediately below the quest title/banner

**Visual Description:**
- Light background panel with border
- Left side: Question text in parchment color
- Right side: Thumbs up/down buttons (no label)
- Consistent with fantasy theme styling

### 2. Feedback Modal - First Quest Completion
**Trigger:** Automatically appears after completing the first quest  
**Purpose:** Encourage users to provide feedback early in their journey

**Visual Elements:**
- Full-screen overlay with dark backdrop
- Centered modal with fantasy panel styling
- Sparkles icon (✨) in arcane-colored circle at top
- Title: "How was your first quest?"
- Subtitle: "Your feedback helps us make Storm the Keep better!"
- Two large clickable cards:
  - Thumbs up with "Great!" label (green hover)
  - Thumbs down with "Needs work" label (red hover)
- "Skip for now" text button at bottom

**Flow:**
1. User completes first quest
2. Modal appears automatically
3. If thumbs up → Thank you screen
4. If thumbs down → Text input screen → Thank you screen
5. If skip → Modal closes

### 3. Feedback Modal - Three Lorekeeper Quests
**Trigger:** Automatically appears after completing 3 quests for the Lorekeeper agent  
**Purpose:** Gather feedback on the first agent experience

**Visual Elements:**
- Same modal styling as first quest feedback
- Title: "How has [Agent Name] been as your guide?"
- Same interaction pattern as first quest feedback

### 4. Text Feedback Screen (for negative feedback)
**Trigger:** Shown when user clicks thumbs down in any feedback modal  
**Purpose:** Collect detailed feedback about issues

**Visual Elements:**
- Same modal styling
- Title: "Tell us more"
- Text: "Help us improve by sharing what went wrong or what could be better."
- Large textarea for feedback input
- Two buttons at bottom:
  - "Skip" (secondary button)
  - "Submit Feedback" (primary arcane button)

### 5. Thank You Screen
**Trigger:** Shown after submitting any feedback from a modal  
**Purpose:** Thank user and remind them where to give feedback in the future

**Visual Elements:**
- Checkmark/sparkles icon in green circle with glow animation
- Title: "Thank you!"
- Text: "Your feedback helps us improve Storm the Keep."
- Info box with:
  - 💡 icon and "Tip:" heading
  - Text: "You can always give feedback"
  - Bulleted list:
    - "At the top of any quest panel"
    - "On the agent profile pages"
    - "In the settings menu"
- "Continue" button (primary arcane button)

## State Management
- Feedback prompts are tracked to prevent showing the same prompt multiple times
- State persists across sessions
- Flags tracked:
  - `firstQuestFeedbackShown`: Prevents showing first quest prompt again
  - `lorekeeperThreeQuestsFeedbackShown`: Prevents showing agent feedback prompt again

## Telemetry
All feedback submissions include a `source` property:
- `source: 'modal-prompt'` - Feedback from automatic prompts
- `source: undefined` - Feedback from always-visible buttons

This allows analytics to distinguish between proactive and passive feedback collection.

## Accessibility
- All buttons have proper hover states
- Modal can be dismissed with close button or clicking backdrop
- Keyboard navigation supported (Tab, Enter, Escape)
- Focus automatically placed on textarea when text feedback screen appears

## Theme Consistency
All new UI elements use the existing fantasy theme styling:
- `fantasy-panel` class for modal backgrounds
- `fantasy-button-arcane` for primary actions
- Arcane colors for accents and highlights
- Parchment colors for text
- Stone colors for backgrounds and borders
