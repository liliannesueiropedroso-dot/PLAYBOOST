import { Award, CornerDownRight, Flag, Flame, Heart, Laugh, Pin, Sparkles, ThumbsUp } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { postGameComment, reactToComment, submitModerationReport } from '../services/arcadeService';
import { CommentRecord, GameRecord, ReactionType } from '../types/arcade';
import { checkProfanityAndSpam, checkRateLimit } from '../utils/moderation';
import { soundFx } from '../utils/soundFx';

interface CommentsSectionProps {
  game: GameRecord;
  comments: CommentRecord[];
  onCommentAdded: (comment: CommentRecord) => void;
  onReactionUpdated: (commentId: string, reaction: ReactionType) => void;
  onConfetti: () => void;
}

const REACTIONS: { key: ReactionType; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'like', label: 'Me gusta', Icon: ThumbsUp },
  { key: 'love', label: 'Encanta', Icon: Heart },
  { key: 'wow', label: 'Asombro', Icon: Sparkles },
  { key: 'fire', label: 'Fuego', Icon: Flame },
  { key: 'laugh', label: 'Risa', Icon: Laugh },
];

export function CommentsSection({
  game,
  comments,
  onCommentAdded,
  onReactionUpdated,
  onConfetti,
}: CommentsSectionProps) {
  const { account, signInWithGoogle } = useAuth();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentRecord | null>(null);
  const [sortBy, setSortBy] = useState<'featured' | 'recent'>('featured');
  const [visibleLimit, setVisibleLimit] = useState(6);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [lastPostMs, setLastPostMs] = useState<number | null>(null);

  const sortedTopLevel = useMemo(() => {
    const roots = comments.filter((c) => !c.parentId && c.status === 'active');
    return [...roots].sort((a, b) => {
      if (sortBy === 'featured') {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        const sumA = Object.values(a.reactions).reduce((acc, v) => acc + v, 0);
        const sumB = Object.values(b.reactions).reduce((acc, v) => acc + v, 0);
        return sumB - sumA || b.createdAtMs - a.createdAtMs;
      }
      return b.createdAtMs - a.createdAtMs;
    });
  }, [comments, sortBy]);

  const repliesByParent = useMemo(() => {
    const map: Record<string, CommentRecord[]> = {};
    for (const c of comments) {
      if (c.parentId && c.status === 'active') {
        if (!map[c.parentId]) map[c.parentId] = [];
        map[c.parentId].push(c);
      }
    }
    return map;
  }, [comments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!account) {
      await signInWithGoogle();
      return;
    }

    const rate = checkRateLimit(lastPostMs, Date.now(), 4000);
    if (!rate.allowed) {
      setErrorMsg(`Espera ${rate.waitSeconds}s antes de publicar otro comentario.`);
      return;
    }

    const mod = checkProfanityAndSpam(text);
    if (!mod.allowed) {
      setErrorMsg(mod.reason || 'Comentario rechazado por moderación.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await postGameComment(game, account, text, replyTo?.id);
      onCommentAdded(res.comment);
      setLastPostMs(Date.now());
      setText('');
      setReplyTo(null);
      soundFx.playPop(620);
      onConfetti();
      setStatusMsg('Comentario publicado.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo publicar el comentario.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReact = async (comment: CommentRecord, reaction: ReactionType) => {
    onReactionUpdated(comment.id, reaction);
    soundFx.playPop(700);
    if (account) {
      await reactToComment(game.id, comment, reaction);
    }
  };

  const handleReportComment = async (comment: CommentRecord) => {
    if (!account) {
      setErrorMsg('Inicia sesión con Google para reportar comentarios.');
      return;
    }
    await submitModerationReport({
      targetType: 'comment',
      targetId: comment.id,
      gameId: game.id,
      reporterId: account.uid,
      reason: 'Contenido inapropiado o spam',
      details: comment.text.slice(0, 120),
    });
    setStatusMsg('Comentario enviado a la cola de moderación.');
  };

  const visibleComments = sortedTopLevel.slice(0, visibleLimit);

  return (
    <section aria-labelledby="comments-heading" className="rounded-3xl bg-white dark:bg-[#12121C] border border-[#E6ECF5] dark:border-white/10 p-6 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="comments-heading" className="text-xl font-extrabold text-[#1E293B] dark:text-[#F5F7FF]">
            Comunidad ({comments.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#9AA3B2]">
            Respuestas, menciones con @usuario y reacciones verificadas.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 w-fit">
          <button
            type="button"
            onClick={() => setSortBy('featured')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              sortBy === 'featured'
                ? 'bg-[#7C5CFF] text-white'
                : 'text-[#64748B] dark:text-[#9AA3B2]'
            }`}
          >
            Destacados
          </button>
          <button
            type="button"
            onClick={() => setSortBy('recent')}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              sortBy === 'recent'
                ? 'bg-[#7C5CFF] text-white'
                : 'text-[#64748B] dark:text-[#9AA3B2]'
            }`}
          >
            Recientes
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {replyTo && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#7C5CFF]/10 text-xs text-[#1E293B] dark:text-[#F5F7FF]">
            <span>Respondiendo a @{replyTo.authorName}</span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-rose-600 dark:text-[#FB7185] font-semibold"
            >
              Cancelar
            </button>
          </div>
        )}
        <label htmlFor="comment-box" className="sr-only">
          Escribe un comentario
        </label>
        <textarea
          id="comment-box"
          rows={3}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            account
              ? 'Comparte tu récord, consejos o menciona a @usuario...'
              : 'Inicia sesión con Google para comentar y reaccionar...'
          }
          className="w-full rounded-2xl bg-[#F6F8FC] dark:bg-[#0A0A12] border border-[#E6ECF5] dark:border-white/10 p-3.5 text-sm text-[#1E293B] dark:text-[#F5F7FF] placeholder:text-[#64748B] dark:placeholder:text-[#9AA3B2] focus:outline-none focus:border-[#7C5CFF]"
        />
        {errorMsg && <p className="text-xs text-rose-600 dark:text-[#FB7185] font-semibold">{errorMsg}</p>}
        {statusMsg && <p className="text-xs text-emerald-600 dark:text-[#A3E635] font-semibold">{statusMsg}</p>}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[#64748B] dark:text-[#9AA3B2] font-mono-tabular">
            {text.length}/500
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-[#7C5CFF] text-white text-xs font-bold hover:bg-[#6A48EE] disabled:opacity-60 transition-colors shadow-sm"
          >
            {account ? (submitting ? 'Publicando...' : 'Publicar comentario') : 'Acceder para comentar'}
          </button>
        </div>
      </form>

      {visibleComments.length === 0 ? (
        <p className="text-sm text-[#64748B] dark:text-[#9AA3B2] py-4 text-center">
          Aún no hay comentarios. Sé el primero en opinar.
        </p>
      ) : (
        <div className="divide-y divide-[#E6ECF5] dark:divide-white/5">
          {visibleComments.map((comment) => {
            const replies = repliesByParent[comment.id] || [];
            return (
              <div key={comment.id} className="py-5 space-y-3">
                <CommentItem
                  comment={comment}
                  onReact={handleReact}
                  onReply={() => {
                    setReplyTo(comment);
                    setText(`@${comment.authorName} `);
                  }}
                  onReport={() => void handleReportComment(comment)}
                />
                {replies.length > 0 && (
                  <div className="pl-6 sm:pl-10 space-y-3 border-l border-[#E6ECF5] dark:border-white/10">
                    {replies.map((reply) => (
                      <CommentItem
                        key={reply.id}
                        comment={reply}
                        isReply
                        onReact={handleReact}
                        onReply={() => {
                          setReplyTo(comment);
                          setText(`@${reply.authorName} `);
                        }}
                        onReport={() => void handleReportComment(reply)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {sortedTopLevel.length > visibleLimit && (
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + 6)}
            className="px-4 py-2 rounded-xl border border-[#E6ECF5] dark:border-white/15 text-xs font-bold text-[#1E293B] dark:text-[#F5F7FF] hover:border-[#7C5CFF]"
          >
            Cargar más comentarios
          </button>
        </div>
      )}
    </section>
  );
}

function CommentItem({
  comment,
  isReply,
  onReact,
  onReply,
  onReport,
}: {
  comment: CommentRecord;
  isReply?: boolean;
  onReact: (comment: CommentRecord, reaction: ReactionType) => void;
  onReply: () => void;
  onReport: () => void;
}) {
  const renderTextWithMentions = (raw: string) => {
    const parts = raw.split(/(@[a-zA-Z0-9_.\u00C0-\u017F]+)/g);
    return parts.map((part, i) =>
      part.startsWith('@') ? (
        <span key={i} className="text-[#0284C7] dark:text-[#22D3EE] font-semibold">
          {part}
        </span>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      ),
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {comment.isFeatured && (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-[#A3E635] font-semibold">
              <Pin className="w-3.5 h-3.5" />
              <span>Destacado ·</span>
            </span>
          )}
          <span className="font-bold text-[#1E293B] dark:text-[#F5F7FF] text-sm">
            {comment.authorName}
          </span>
          {comment.authorBadges.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[#7C5CFF] dark:text-[#22D3EE]">
              <Award className="w-3.5 h-3.5" />
              <span>{comment.authorBadges.join(' · ')}</span>
            </span>
          )}
          <span className="text-slate-400 dark:text-[#9AA3B2]">
            · {new Date(comment.createdAtMs).toLocaleDateString('es-ES')}
          </span>
        </div>

        <button
          type="button"
          onClick={onReport}
          aria-label={`Reportar comentario de ${comment.authorName}`}
          className="text-xs text-slate-400 hover:text-[#FB7185] transition-colors inline-flex items-center gap-1"
        >
          <Flag className="w-3 h-3" />
          <span>Reportar</span>
        </button>
      </div>

      <p className="text-sm text-slate-700 dark:text-[#E2E8F0] leading-relaxed">
        {renderTextWithMentions(comment.text)}
      </p>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {REACTIONS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            aria-label={`${label} (${comment.reactions[key]})`}
            onClick={() => onReact(comment, key)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#9AA3B2] hover:border-[#7C5CFF] hover:text-slate-900 dark:hover:text-[#F5F7FF] transition-colors font-mono-tabular"
          >
            <Icon className="w-3 h-3" />
            <span>{comment.reactions[key]}</span>
          </button>
        ))}

        {!isReply && (
          <button
            type="button"
            onClick={onReply}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 dark:text-[#9AA3B2] hover:text-[#7C5CFF] transition-colors"
          >
            <CornerDownRight className="w-3 h-3" />
            <span>Responder</span>
          </button>
        )}
      </div>
    </div>
  );
}
