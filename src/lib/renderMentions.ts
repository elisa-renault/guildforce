// Helper to render mentions in markdown content
export const renderMentions = (content: string): string => {
  // Replace @username with a styled span (handled in markdown rendering)
  return content.replace(
    /@(\w+)/g,
    '**[@$1](/profile/$1)**'
  );
};
