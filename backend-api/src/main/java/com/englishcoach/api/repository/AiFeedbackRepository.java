package com.englishcoach.api.repository;

import com.englishcoach.api.model.AiFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface AiFeedbackRepository extends JpaRepository<AiFeedback, UUID> {
    @Query("SELECT f FROM AiFeedback f JOIN FETCH f.message m WHERE m.id IN :messageIds")
    List<AiFeedback> findAllByMessageIds(@Param("messageIds") Collection<UUID> messageIds);
}
