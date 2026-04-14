from rest_framework import permissions

class IsRecruiter(permissions.BasePermission):
    """
    Allows access only to users with the 'RECRUITER' role.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and getattr(request.user, 'role', '') == 'RECRUITER')

class IsCandidate(permissions.BasePermission):
    """
    Allows access only to users with the 'CANDIDATE' role.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and getattr(request.user, 'role', '') == 'CANDIDATE')

class IsJobOwner(permissions.BasePermission):
    """
    Custom object-level permission mapping for Jobs.
    """
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.created_by == request.user
