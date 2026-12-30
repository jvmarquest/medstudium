import { supabase } from '../supabase';

/**
 * Placeholder para futura geração de ilustrações educacionais no servidor.
 * Mantém a assinatura pública sem logs verbosos ou envio de dados sensíveis.
 */
export const generateTopicIllustration = async (
  topic: string,
  themeId: string
): Promise<string | null> => {
  const safeThemeId = String(themeId || '').trim();
  const safeTopic = String(topic || '').trim();

  if (!safeThemeId || !safeTopic) {
    return null;
  }

  try {
    const seed = encodeURIComponent(`${safeThemeId}-${safeTopic.length}`);
    const imageUrl = `https://picsum.photos/seed/${seed}/800/600`;

    const { error } = await supabase
      .from('themes')
      .update({ image_url: imageUrl })
      .eq('id', safeThemeId);

    if (error) {
      console.warn('[ImageService] Não foi possível salvar imagem do tema.');
    }

    return imageUrl;
  } catch {
    console.warn('[ImageService] Falha ao gerar ilustração.');
    return null;
  }
};
