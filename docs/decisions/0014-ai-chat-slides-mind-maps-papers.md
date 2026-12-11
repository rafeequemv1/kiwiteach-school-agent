# 0014 Slides, mind maps and class tests from the AI chat

## Context

The old AI chat could make question papers, slides and mind maps through tool
calls. The new chat only answered in text. Tool calling on Workers AI models is
uneven, and the fake model used in tests can't exercise it, so this needed a
design that works with any model.

## Decision

**Slides and mind maps are formats, not tools**

- The chat box has a **Make** choice: Answer, Slides or Mind map. It is sent as
  `format` in the ask body. The prompt version is now `chat-3`.
- For slides or a mind map, the prompt asks the model for one fenced block in a
  fixed, simple format:
  - `slides`: slides split by `---`, each with a `# title`, `- bullets` and an
    optional `Notes:` line.
  - `mindmap`: a nested `- ` list with one root.
- The app draws these blocks instead of showing them as code. The readers are in
  `apps/web/src/features/ai-chat/made/parse.ts`. They are lenient, keeping what
  they can read, and capped at 30 slides and 80 mind-map nodes.
  - **Slide deck:** previous/next buttons and a Present button (full screen,
    arrow keys move between slides). Download PowerPoint uses `pptxgenjs`,
    loaded only when clicked.
  - **Mind map:** a left-to-right tree drawn as SVG, with a colour per branch.
    It uses fixed colours on white, so the downloaded image matches the screen.
- The block stays in the saved message as text, so an old chat draws the same
  way when it is opened again, and nothing new is stored.

**Question papers come from the question bank, not the model.** "Make a class
test" in the chat box uses the existing class test builder (`createTest`). It
takes questions from the chat's chapter, or the chapter just picked, in the
school's question bank. The teacher then opens the test to review, replace
questions and print it. The model does not write questions into a test, because
bank questions are reviewed and model-written ones are not.

## Not done

- Images inside slides.
- Editing a slide deck in the app (the PowerPoint file can be edited).
- Letting the model call tools by itself.
