export interface CommentUser {
  id: number;
  name: string;
  avatar?: string | null;
  role?: string | null;
}

export interface ReusableComment {
  id: number;
  content: string;
  targetId: number;
  userId: number;
  userName: string;
  userAvatar?: string | null;
  userRole?: string | null;
  parentId?: number | null;
  parentUserName?: string | null;
  parentUserAvatar?: string | null;
  createdAt: string;
  updatedAt: string;
  replies?: ReusableComment[];
  replyCount?: number;
}

export interface CommentPage<TComment = ReusableComment> {
  content: TComment[];
  totalElements: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  hasNext?: boolean;
  hasPrevious?: boolean;
}

export interface CreateCommentInput {
  targetId: number;
  content: string;
  parentId?: number | null;
}

export interface CommentApi<TComment = ReusableComment> {
  createComment(input: CreateCommentInput): Promise<TComment>;
  getComments(targetId: number, page?: number, size?: number): Promise<CommentPage<TComment>>;
  getCommentReplies(commentId: number, page?: number, size?: number): Promise<CommentPage<TComment>>;
  getCommentById?(commentId: number): Promise<TComment>;
  deleteComment(commentId: number): Promise<void>;
  countComments?(targetId: number): Promise<number>;
}
