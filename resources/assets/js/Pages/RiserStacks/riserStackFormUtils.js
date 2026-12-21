import {closestCenter, pointerWithin} from '@dnd-kit/core';

export function filterHoldingAreaSingers(singers, filterData) {
    const searchTerm = (filterData['user.name'] ?? '').trim().toLowerCase();
    const voicePartIds = filterData['enrolments.voice_part_id'] ?? [];
    const ensembleIds = filterData['enrolments.ensemble_id'] ?? [];
    const roleIds = filterData['roles.id'] ?? [];

    return singers.filter(singer =>
        (singer.user.name ?? '').toLowerCase().includes(searchTerm) &&
        (voicePartIds.length === 0 ||
            (singer.enrolments ?? []).some(enrolment =>
                voicePartIds.some(voicePartId => String(enrolment.voice_part_id) === String(voicePartId))
            )) &&
        (ensembleIds.length === 0 ||
            (singer.enrolments ?? []).some(enrolment =>
                ensembleIds.some(ensembleId => String(enrolment.ensemble_id) === String(ensembleId))
            )) &&
        (roleIds.length === 0 ||
            (singer.roles ?? []).some(role => roleIds.some(roleId => String(role.id) === String(roleId)))
        )
    );
}

/** @param {Parameters<import('@dnd-kit/core').CollisionDetection>[0]} args */
export function getDragCollision(args) {
    const droppableRects = new Map(args.droppableRects);

    args.droppableContainers.forEach(({id, node}) => {
        const currentRect = node.current?.getBoundingClientRect();

        if (currentRect) {
            droppableRects.set(id, currentRect);
        } else {
            droppableRects.delete(id);
        }
    });

    const collisionArgs = {
        ...args,
        droppableRects,
    };

    return args.pointerCoordinates ? pointerWithin(collisionArgs) : closestCenter(collisionArgs);
}

export function centerDragPreviewOverCursor({activatorEvent, activeNodeRect, overlayNodeRect, transform}) {
    if (!activatorEvent || !activeNodeRect || !overlayNodeRect || !('clientX' in activatorEvent)) {
        return transform;
    }

    return {
        ...transform,
        x: transform.x + activatorEvent.clientX - activeNodeRect.left - overlayNodeRect.width / 2,
        y: transform.y + activatorEvent.clientY - activeNodeRect.top - overlayNodeRect.height / 2,
    };
}
