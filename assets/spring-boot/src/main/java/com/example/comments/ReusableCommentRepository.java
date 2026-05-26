package com.example.comments;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReusableCommentRepository extends JpaRepository<ReusableComment, Long> {
    Page<ReusableComment> findByTargetIdAndParentIsNullAndDeletedFalseOrderByCreatedAtDesc(
            Long targetId, Pageable pageable);

    List<ReusableComment> findByParentIdAndDeletedFalseOrderByCreatedAtAsc(Long parentId);

    long countByTargetIdAndDeletedFalse(Long targetId);
}
