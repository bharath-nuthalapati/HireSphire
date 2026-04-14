from rest_framework import generics, viewsets, permissions, status
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from django.db.models import Q
from .models import Job, Application
from .serializers import RegisterSerializer, UserSerializer, JobSerializer, ApplicationSerializer
from .permissions import IsRecruiter, IsCandidate, IsJobOwner

User = get_user_model()

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer

class UserView(generics.RetrieveAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class JobViewSet(viewsets.ModelViewSet):
    queryset = Job.objects.all()
    serializer_class = JobSerializer
    
    def get_permissions(self):
        if self.action in ['create']:
            permission_classes = [permissions.IsAuthenticated, IsRecruiter]
        elif self.action in ['update', 'partial_update', 'destroy']:
            permission_classes = [permissions.IsAuthenticated, IsRecruiter, IsJobOwner]
        else:
            permission_classes = [permissions.AllowAny]
        return [permission() for permission in permission_classes]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ApplicationViewSet(viewsets.ModelViewSet):
    serializer_class = ApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if getattr(user, 'role', '') == 'RECRUITER':
            # Recruiters see applications for jobs they created
            return Application.objects.filter(job__created_by=user)
        # Candidates see their own applications
        return Application.objects.filter(candidate=user)

    def get_permissions(self):
        if self.action in ['create']:
            # Only candidates can create applications
            permission_classes = [permissions.IsAuthenticated, IsCandidate]
        else:
            permission_classes = [permissions.IsAuthenticated]
        return [permission() for permission in permission_classes]

    def perform_create(self, serializer):
        # Prevent applying to the same job twice (integrity error will be thrown by unique_together,
        # but we can also manually check or let the serializer handle it)
        serializer.save(candidate=self.request.user)

