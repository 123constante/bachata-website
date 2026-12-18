// Pop-up sizes in px (the round 2 event page mockup, .pop): the site's html font is about
// 13.5px on phones, so the rem sizes the shared pop-ups use render about 16% small.
// Opt-in (AuthPromptModal `pxSizes`, GoingProfilePrompt), so other pop-ups keep their look.
export const POP_PX = {
  content: 'p-[24px]',
  header: 'text-center space-y-[8px]',
  title: 'px-[24px] text-[24px] font-bold leading-[24px] tracking-[-0.025em] text-foreground',
  words: 'text-[16px] leading-[24px] text-muted-foreground',
  actions: 'mt-[40px] flex flex-col gap-[12px]',
  button: 'h-auto min-h-[44px] w-full text-[14px] [line-height:normal]',
} as const;
