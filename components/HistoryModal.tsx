import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useUser } from '../contexts/UserContext';
import { ModalBase } from './ModalBase';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({ isOpen, onClose }) => {
  const { session } = useUser();
  const [historyThemes, setHistoryThemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !session?.user) return;
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('themes')
          .select('id, nome, especialidade, created_at')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(10);

        if (error) throw error;
        setHistoryThemes(data || []);
      } catch (err) {
        if (import.meta.env.DEV) {
          console.error('Error fetching history:', err);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [isOpen, session?.user]);

  return (
    <ModalBase isOpen={isOpen} onClose={onClose} title="Histórico de Adições" maxWidthClass="max-w-md">
      <div className="max-h-[60vh] overflow-y-auto">
        {loading ? (
          <div className="flex justify-center items-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        ) : historyThemes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
            <span className="material-symbols-outlined text-4xl text-slate-300 mb-2" aria-hidden="true">
              history
            </span>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Nenhum tema adicionado recentemente.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {historyThemes.map((item) => (
              <div
                key={item.id}
                className="p-4 flex items-center gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="size-10 rounded-lg bg-[#FFF1F2] dark:bg-[#300809] text-primary-dark dark:text-primary-light flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {item.especialidade === 'Cardiologia' ? 'cardiology' : 'medical_services'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold truncate text-slate-900 dark:text-white">{item.nome}</h4>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{item.especialidade}</span>
                    <span aria-hidden="true">•</span>
                    <span>{new Date(item.created_at).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ModalBase>
  );
};
