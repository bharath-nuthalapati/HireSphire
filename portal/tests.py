from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient
from django.contrib.auth import get_user_model
from .models import Job, Application

User = get_user_model()

class PortalAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        
        # Create Recruiter
        self.recruiter = User.objects.create_user(
            username='recruiter_user',
            password='testpassword123',
            email='recruiter@test.com',
            role='RECRUITER'
        )
        
        # Create Candidate
        self.candidate = User.objects.create_user(
            username='candidate_user',
            password='testpassword123',
            email='candidate@test.com',
            role='CANDIDATE'
        )
        
        # URLs
        self.register_url = reverse('register')
        self.login_url = reverse('login')
        self.job_list_url = reverse('job-list')
        self.application_list_url = reverse('application-list')

    def test_registration(self):
        data = {
            'username': 'new_candidate',
            'password': 'strongpassword',
            'email': 'new_candidate@test.com',
            'role': 'CANDIDATE'
        }
        response = self.client.post(self.register_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(User.objects.count(), 3)

    def test_login(self):
        data = {
            'username': 'candidate_user',
            'password': 'testpassword123'
        }
        response = self.client.post(self.login_url, data)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)

    def get_token(self, user, password='testpassword123'):
        response = self.client.post(self.login_url, {'username': user.username, 'password': password})
        return response.data['access']

    def test_recruiter_can_post_job(self):
        token = self.get_token(self.recruiter)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        
        data = {
            'title': 'Software Engineer',
            'description': 'Build cool stuff.',
            'company_name': 'Tech Corp'
        }
        response = self.client.post(self.job_list_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Job.objects.count(), 1)
        self.assertEqual(Job.objects.first().created_by, self.recruiter)

    def test_candidate_cannot_post_job(self):
        token = self.get_token(self.candidate)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        
        data = {
            'title': 'Software Engineer',
            'description': 'Build cool stuff.',
            'company_name': 'Tech Corp'
        }
        response = self.client.post(self.job_list_url, data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_candidate_can_apply(self):
        # Setup job
        job = Job.objects.create(title='Developer', description='Dev', company_name='Co', created_by=self.recruiter)
        
        token = self.get_token(self.candidate)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        
        data = {'job': job.id}
        response = self.client.post(self.application_list_url, data)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Application.objects.count(), 1)

    def test_recruiter_cannot_apply(self):
        # Setup job
        job = Job.objects.create(title='Developer', description='Dev', company_name='Co', created_by=self.recruiter)
        
        token = self.get_token(self.recruiter)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        
        data = {'job': job.id}
        response = self.client.post(self.application_list_url, data)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_application_visibility(self):
        # Setup job and application
        job = Job.objects.create(title='Developer', description='Dev', company_name='Co', created_by=self.recruiter)
        Application.objects.create(job=job, candidate=self.candidate)
        
        # Recruiter sees it
        token_recruiter = self.get_token(self.recruiter)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token_recruiter)
        response_recruiter = self.client.get(self.application_list_url)
        self.assertEqual(len(response_recruiter.data), 1)

        # Candidate sees it
        token_candidate = self.get_token(self.candidate)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token_candidate)
        response_candidate = self.client.get(self.application_list_url)
        self.assertEqual(len(response_candidate.data), 1)
        
        # Another candidate does not see it
        another_candidate = User.objects.create_user(username='other', password='pw', role='CANDIDATE')
        token_other = self.get_token(another_candidate, 'pw')
        self.client.credentials(HTTP_AUTHORIZATION='Bearer ' + token_other)
        response_other = self.client.get(self.application_list_url)
        self.assertEqual(len(response_other.data), 0)
