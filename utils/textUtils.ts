/**
 * Splits a long string into chunks based on a max length, 
 * trying to preserve paragraph boundaries.
 */
export const splitTextByLength = (text: string, maxLength: number = 3000): string[] => {
  if (!text) return [];
  
  // Normalize line endings
  const normalizedText = text.replace(/\r\n/g, '\n');
  
  // Split by paragraphs (double newline usually) or single newline
  const paragraphs = normalizedText.split('\n');
  
  const chunks: string[] = [];
  let currentChunk = "";

  for (const para of paragraphs) {
    // +1 for the newline character we'll add back
    if ((currentChunk.length + para.length + 1) <= maxLength) {
      currentChunk += (currentChunk ? '\n' : '') + para;
    } else {
      // Current chunk is full, push it
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      
      // If the paragraph itself is larger than maxLength (rare but possible)
      // We must split it hard
      if (para.length > maxLength) {
        // Simple hard split for massive paragraphs
        let remaining = para;
        while (remaining.length > 0) {
          if (remaining.length > maxLength) {
            chunks.push(remaining.substring(0, maxLength));
            remaining = remaining.substring(maxLength);
          } else {
            currentChunk = remaining;
            remaining = "";
          }
        }
      } else {
        currentChunk = para;
      }
    }
  }

  // Push the final chunk
  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks.filter(c => c.trim().length > 0);
};
