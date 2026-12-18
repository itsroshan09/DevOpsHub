import { useEffect, useState, type FormEvent } from 'react'
import './App.css'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  clearAccessToken,
  createIncident,
  getAccessToken,
  getDashboardSummary,
  getIncidents,
  getIncidentUpdates,
  getIncidentHistory,
  addIncidentUpdate,
  login,
  getCurrentUser,
  getServices,
  transitionIncident,
  assignIncident,
  getAssignableUsers,
  type AssignableUser,
  type CurrentUser,
  type IncidentStatus,
  saveAccessToken,
  type DashboardSummary,
  type Incident,
  type IncidentUpdate,
  type IncidentHistoryItem,
  getIncidentById,
  type IncidentSeverity,
  type Service,
  refreshSession, logout,
  getActivity,
  type ActivityEvent,
  getEngineeringMetrics,
  type EngineeringMetrics,
  createService,
  getUsers,
  createUser,
  deactivateUser,
  reactivateUser,
  type CreateUserRequest,
  type UserRole,
  deactivateService,
  reactivateService,
} from './api/devopsHubApi'

function formatStatus(status: Incident['status']): string {
  return status.replace('_', ' ')
}

function formatIncidentId(id: number): string {
  return `INC-${String(id).padStart(4, '0')}`
}

function formatAssignee(incident: Incident): string {
  return incident.assigneeEmail ?? 'Unassigned'
}

function formatHistoryType(type: string): string {
  const labels: Record<string, string> = {
    INCIDENT_CREATED: 'Incident created',
    INCIDENT_ASSIGNED: 'Assignee changed',
    SEVERITY_CHANGED: 'Severity changed',
    STATUS_CHANGED: 'Status changed',
    INVESTIGATION_UPDATE: 'Investigation update',
  }

  return labels[type] ?? type.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (char) => char.toUpperCase())
}
function getUserInitials(user: CurrentUser | null): string {
  const name = user?.displayName?.trim()

  if (name) {
    return name
        .split(/\\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
  }

  return user?.email?.slice(0, 2).toUpperCase() ?? 'DH'
}

type WorkspaceView =
    | 'dashboard'
    | 'incidents'
    | 'services'
    | 'activity'
    | 'users'
    | 'metrics'
function App() {

  const [token, setToken] = useState<string | null>(() => getAccessToken())
  const [sessionChecking, setSessionChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [incidents, setIncidents] = useState<Incident[]>([])
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState<string | null>(null)

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createTitle, setCreateTitle] = useState('')
  const [createDescription, setCreateDescription] = useState('')

  const [createSeverity, setCreateSeverity] =
      useState<IncidentSeverity>('MEDIUM')
  const [services, setServices] = useState<Service[]>([])
  const [serviceStatusFilter, setServiceStatusFilter] =
      useState<'ALL' | 'ACTIVE' | 'DEACTIVATED'>('ALL')

  const [serviceSortOrder, setServiceSortOrder] =
      useState<'ASC' | 'DESC'>('ASC')
  const [servicePage, setServicePage] = useState(0)
  const servicePageSize = 10

  const [serviceActionLoadingId, setServiceActionLoadingId] =
      useState<number | null>(null)

  const [serviceActionError, setServiceActionError] =
      useState<string | null>(null)

  const [serviceActionSuccess, setServiceActionSuccess] =
      useState<string | null>(null)
  const [showServiceForm, setShowServiceForm] = useState(false)
  const [serviceName, setServiceName] = useState('')
  const [serviceDescription, setServiceDescription] = useState('')
  const [serviceSubmitting, setServiceSubmitting] = useState(false)
  const [serviceFormError, setServiceFormError] = useState<string | null>(null)
  const [serviceFormSuccess, setServiceFormSuccess] = useState<string | null>(null)
  const [servicesLoading, setServicesLoading] = useState(false)
  const [servicesError, setServicesError] = useState<string | null>(null)
  const [createServiceId, setCreateServiceId] = useState('')
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [createSuccess, setCreateSuccess] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityError, setActivityError] = useState<string | null>(null)
  const [activityPageNumber, setActivityPageNumber] = useState(0)
  const [activityTotalPages, setActivityTotalPages] = useState(0)
  const [engineeringMetrics, setEngineeringMetrics] = useState<EngineeringMetrics | null>(null)
  const [engineeringMetricsLoading, setEngineeringMetricsLoading] = useState(false)
  const [engineeringMetricsError, setEngineeringMetricsError] = useState<string | null>(null)
  const [metricsDays, setMetricsDays] = useState<7 | 30 | 90>(30)
  const [metricsRefreshKey, setMetricsRefreshKey] = useState(0)
  const validViews: WorkspaceView[] = [
    'dashboard',
    'incidents',
    'services',
    'activity',
    'users',
    'metrics',
  ]
  const [responderPage, setResponderPage] = useState(1)

  const RESPONDERS_PER_PAGE = 5
  const routeSegment = location.pathname.split('/').filter(Boolean)[0]

  const activeView: WorkspaceView = validViews.includes(
      routeSegment as WorkspaceView,
  )
      ? (routeSegment as WorkspaceView)
      : 'dashboard'
  const [visitorCount, setVisitorCount] = useState<string | null>(null);

  function IncidentTrendChart({
                                data,
                              }: {
    data: EngineeringMetrics['incidentTrends']
  }) {
    const width = 900
    const height = 280

    const left = 55
    const right = 20
    const top = 20
    const bottom = 45

    const chartWidth = width - left - right
    const chartHeight = height - top - bottom

    const maxCount = Math.max(
        1,
        ...data.map((item) => item.incidentCount),
    )

    const points = data.map((item, index) => {
      const x = data.length <= 1
          ? left + chartWidth / 2
          : left + (index / (data.length - 1)) * chartWidth

      const y =
          top +
          chartHeight -
          (item.incidentCount / maxCount) * chartHeight

      return {
        ...item,
        x,
        y,
      }
    })

    const tickIndexes = Array.from(
        new Set(
            Array.from({ length: 5 }, (_, index) =>
                Math.round((index * (data.length - 1)) / 4),
            ),
        ),
    )

    function formatDate(date: string): string {
      const [year, month, day] = date.split('-').map(Number)

      return new Date(year, month - 1, day).toLocaleDateString(
          undefined,
          { month: 'short', day: 'numeric' },
      )
    }

    if (data.length === 0) {
      return <p>No daily incident data is available.</p>
    }

    return (
        <section className="incident-trend-card" aria-labelledby="trend-chart-heading">
          <div className="panel-heading">
            <div>
              <h2 id="trend-chart-heading">Incidents created over time</h2>
              <p>Daily incident creation activity during the selected period.</p>
            </div>
          </div>

          <div className="incident-trend-chart">
            <svg
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label={`Daily incident trend chart showing ${data.length} days and ${data.reduce((sum, item) => sum + item.incidentCount, 0)} total incidents.`}
                preserveAspectRatio="xMidYMid meet"
            >
              {Array.from({ length: 5 }, (_, index) => {
                const value = Math.ceil(maxCount * (4 - index) / 4)
                const y = top + (index / 4) * chartHeight

                return (
                    <g key={index}>
                      <line
                          x1={left}
                          y1={y}
                          x2={width - right}
                          y2={y}
                          stroke="currentColor"
                          opacity="0.12"
                          strokeDasharray="4 4"
                      />
                      <text
                          x={left - 12}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fill="currentColor"
                      >
                        {value}
                      </text>
                    </g>
                )
              })}

              {points.length > 1 && (
                  <polyline
                      points={points.map(point => `${point.x},${point.y}`).join(' ')}
                      fill="none"
                      stroke="#647cf3"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                  />
              )}

              {points.map((point) => (
                  <circle
                      key={point.date}
                      cx={point.x}
                      cy={point.y}
                      r="3.5"
                      fill="#647cf3"
                  >
                    <title>
                      {formatDate(point.date)}: {point.incidentCount} incidents
                    </title>
                  </circle>
              ))}

              {tickIndexes.map((index) => {
                const point = points[index]

                return (
                    <text
                        key={point.date}
                        x={point.x}
                        y={height - 12}
                        textAnchor="middle"
                        fontSize="11"
                        fill="currentColor"
                    >
                      {formatDate(point.date)}
                    </text>
                )
              })}
            </svg>
          </div>

          <div className="incident-trend-footer">
                <span>
                    {data.reduce((sum, item) => sum + item.incidentCount, 0)} incidents
                </span>
            <span>{data.length} calendar days</span>
          </div>
        </section>
    )
  }

  useEffect(() => {
    const fetchVisitorCount = async () => {
      try {
        const response = await fetch(
            "https://roshanpatil.goatcounter.com/counter/TOTAL.json"
        );

        if (!response.ok) {
          throw new Error("Failed to fetch visitor count");
        }

        const data: { count: string } = await response.json();
        setVisitorCount(data.count);
      } catch (error) {
        console.error("Visitor count error:", error);
      }
    };

    fetchVisitorCount();
  }, []);
  useEffect(() => {
    if (location.pathname === '/') {
      navigate('/dashboard', { replace: true })
    }
  }, [location.pathname, navigate])
  useEffect(() => {
    let active = true

    async function restoreSession() {
      try {
        const response = await refreshSession()

        if (!active) {
          return
        }

        saveAccessToken(response.accessToken)
        setToken(response.accessToken)
      } catch {
        if (!active) {
          return
        }

        clearAccessToken()
        setToken(null)
      } finally {
        if (active) {
          setSessionChecking(false)
        }
      }
    }

    void restoreSession()

    return () => {
      active = false
    }
  }, [])
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [incidentUpdates, setIncidentUpdates] = useState<IncidentUpdate[]>([])
  const [updatesLoading, setUpdatesLoading] = useState(false)
  const [updatesError, setUpdatesError] = useState<string | null>(null)
  const [updateMessage, setUpdateMessage] = useState('')
  const [updateSubmitting, setUpdateSubmitting] = useState(false)
  const [updateSubmitError, setUpdateSubmitError] = useState<string | null>(null)
  const [updateSubmitSuccess, setUpdateSubmitSuccess] = useState<string | null>(null)
  const [incidentHistory, setIncidentHistory] = useState<IncidentHistoryItem[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [userLoading, setUserLoading] = useState(false)
// Admin user management
  const [users, setUsers] = useState<CurrentUser[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError, setUsersError] = useState<string | null>(null)
  const [userStatusFilter, setUserStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DEACTIVATED'>('ALL')
  const [userSortOrder, setUserSortOrder] = useState<'ASC' | 'DESC'>('ASC')
  const [userPage, setUserPage] = useState(0)
  const userPageSize = 10
  const [userActionLoadingId, setUserActionLoadingId] = useState<number | null>(null)
  const [userActionError, setUserActionError] = useState<string | null>(null)
  const [userActionSuccess, setUserActionSuccess] = useState<string | null>(null)

  const [showUserForm, setShowUserForm] = useState(false)
  const [userFormError, setUserFormError] = useState<string | null>(null)
  const [userFormSuccess, setUserFormSuccess] = useState<string | null>(null)

  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPassword, setNewUserPassword] = useState('')
  const [newUserRole, setNewUserRole] = useState<UserRole>('RESPONDER')

  const [userCreationLoading, setUserCreationLoading] = useState(false)
  const [transitionLoading, setTransitionLoading] = useState(false)
  const [transitionError, setTransitionError] = useState<string | null>(null)
  const [transitionSuccess, setTransitionSuccess] = useState<string | null>(null)

  const [assignableUsers, setAssignableUsers] = useState<AssignableUser[]>([])
  const [assigneeSelection, setAssigneeSelection] = useState('')
  const [assigneesLoading, setAssigneesLoading] = useState(false)
  const [assignmentLoading, setAssignmentLoading] = useState(false)
  const [assignmentError, setAssignmentError] = useState<string | null>(null)
  const [assignmentSuccess, setAssignmentSuccess] = useState<string | null>(null)

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError(null)
    setLoginLoading(true)

    try {
      const response = await login({
        email: email.trim(),
        password,
      })

      if (
          !response.accessToken ||
          response.tokenType.toLowerCase() !== 'bearer'
      ) {
        throw new Error('The server returned an invalid login response.')
      }

      saveAccessToken(response.accessToken)
      setToken(response.accessToken)
      setPassword('')
    } catch (err) {
      setLoginError(
          err instanceof Error ? err.message : 'Unable to sign in.',
      )
    } finally {
      setLoginLoading(false)
    }
  }

  async function handleLogout() {
    setShowProfileMenu(false)
    setShowMobileMenu(false)
    try {
      await logout()
    } catch (err) {
      console.error('Server logout failed:', err)
    } finally {
      clearAccessToken()
      setToken(null)
      setIncidents([])
      setSummary(null)
      setDashboardError(null)
      setCreateError(null)
      setCreateSuccess(null)
      setCreateServiceId('')
      setServices([])
      setServicesError(null)
      setShowCreateForm(false)
      setSelectedIncident(null)
      setDetailLoading(false)
      setDetailError(null)
      setIncidentUpdates([])
      setUpdatesLoading(false)
      setUpdatesError(null)
      setUpdateMessage('')
      setUpdateSubmitting(false)
      setUpdateSubmitError(null)
      setUpdateSubmitSuccess(null)
      setIncidentHistory([])
      setHistoryLoading(false)
      setHistoryError(null)
      setPassword('')
      setCurrentUser(null)
      setUserLoading(false)
      setUsers([])
      setUsersLoading(false)
      setUsersError(null)
      setShowUserForm(false)
      setUserFormError(null)
      setUserFormSuccess(null)
      setNewUserName('')
      setNewUserEmail('')
      setNewUserPassword('')
      setNewUserRole('RESPONDER')
      setUserCreationLoading(false)
      setTransitionLoading(false)
      setTransitionError(null)
      setTransitionSuccess(null)
      setAssignableUsers([])
      setAssigneeSelection('')
      setAssigneesLoading(false)
      setAssignmentLoading(false)
      setAssignmentError(null)
      setAssignmentSuccess(null)
    }
  }

  async function handleIncidentTransition(status: IncidentStatus) {
    if (!selectedIncident || transitionLoading) {
      return
    }

    setTransitionLoading(true)
    setTransitionError(null)
    setTransitionSuccess(null)

    try {
      const updatedIncident = await transitionIncident(
          selectedIncident.id,
          status,
      )

      setSelectedIncident(updatedIncident)

      setIncidents((current) =>
          current.map((incident) =>
              incident.id === updatedIncident.id ? updatedIncident : incident,
          ),
      )

      setTransitionSuccess(
          `Incident status changed to ${formatStatus(updatedIncident.status)}.`,
      )

      try {
        const history = await getIncidentHistory(updatedIncident.id)
        setIncidentHistory(history)
        setHistoryError(null)
      } catch (err) {
        setHistoryError(
            err instanceof Error
                ? err.message
                : 'Status changed, but incident history could not be refreshed.',
        )
      }
    } catch (err) {
      setTransitionError(
          err instanceof Error
              ? err.message
              : 'Unable to change incident status.',
      )
    } finally {
      setTransitionLoading(false)
    }
  }
  async function handleAssignIncident() {
    if (!selectedIncident || !assigneeSelection || assignmentLoading) {
      return
    }

    const userId = Number(assigneeSelection)

    if (!Number.isInteger(userId) || userId <= 0) {
      setAssignmentError('Select a valid assignee.')
      return
    }

    setAssignmentLoading(true)
    setAssignmentError(null)
    setAssignmentSuccess(null)

    try {
      const updatedIncident = await assignIncident(selectedIncident.id, userId)

      setSelectedIncident(updatedIncident)
      setIncidents((current) =>
          current.map((incident) =>
              incident.id === updatedIncident.id ? updatedIncident : incident,
          ),
      )

      setAssignmentSuccess('Incident assigned successfully.')

      try {
        const history = await getIncidentHistory(updatedIncident.id)
        setIncidentHistory(history)
        setHistoryError(null)
      } catch (err) {
        setHistoryError(
            err instanceof Error
                ? err.message
                : 'Incident was assigned, but history could not be refreshed.',
        )
      }
    } catch (err) {
      setAssignmentError(
          err instanceof Error ? err.message : 'Unable to assign incident.',
      )
    } finally {
      setAssignmentLoading(false)
    }
  }
  async function handleOpenIncident(id: number) {
    setDetailLoading(true)
    setDetailError(null)
    setAssignmentError(null)
    setAssignmentSuccess(null)
    setAssigneeSelection('')

    if (
        currentUser &&
        (currentUser.role === 'ADMIN' || currentUser.role === 'RESPONDER')
    ) {
      void loadAssignableUsers()
    } else {
      setAssignableUsers([])
      setAssigneesLoading(false)
    }

    setSelectedIncident(null)
    setIncidentUpdates([])
    setUpdatesLoading(true)
    setUpdatesError(null)
    setUpdateMessage('')
    setUpdateSubmitError(null)
    setUpdateSubmitSuccess(null)
    setIncidentHistory([])
    setHistoryLoading(true)
    setHistoryError(null)

    try {
      const incident = await getIncidentById(id)
      setSelectedIncident(incident)
    } catch (err) {
      setDetailError(
          err instanceof Error
              ? err.message
              : 'Unable to load incident details.',
      )
    } finally {
      setDetailLoading(false)
    }

    try {
      const updates = await getIncidentUpdates(id)
      setIncidentUpdates(updates)
    } catch (err) {
      setUpdatesError(
          err instanceof Error
              ? err.message
              : 'Unable to load investigation updates.',
      )
    } finally {
      setUpdatesLoading(false)
    }

    try {
      const history = await getIncidentHistory(id)
      setIncidentHistory(history)
    } catch (err) {
      setHistoryError(
          err instanceof Error ? err.message : 'Unable to load incident history.',
      )
    } finally {
      setHistoryLoading(false)
    }
  }
  async function handleCreateService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setServiceFormError(null)
    setServiceFormSuccess(null)

    const name = serviceName.trim()
    const description = serviceDescription.trim()

    if (!name) {
      setServiceFormError('Service name is required.')
      return
    }

    if (name.length > 150) {
      setServiceFormError('Service name cannot exceed 150 characters.')
      return
    }

    if (description.length > 5000) {
      setServiceFormError('Description cannot exceed 5000 characters.')
      return
    }

    setServiceSubmitting(true)

    try {
      const createdService = await createService({
        name,
        description,
      })

      setServices(current => [...current, createdService])
      setServiceName('')
      setServiceDescription('')
      setShowServiceForm(false)
      setServiceFormSuccess('Service created successfully.')
    } catch (err) {
      setServiceFormError(
          err instanceof Error
              ? err.message
              : 'Unable to create service.'
      )
    } finally {
      setServiceSubmitting(false)
    }
  }

  async function handleServiceStatusChange(service: Service) {
    setServiceActionError(null)
    setServiceActionSuccess(null)

    setServiceActionLoadingId(service.id)

    try {
      const updatedService = service.active
          ? await deactivateService(service.id)
          : await reactivateService(service.id)

      setServices(current =>
          current.map(item =>
              item.id === updatedService.id ? updatedService : item
          )
      )

      setServiceActionSuccess(
          service.active
              ? `${service.name} deactivated successfully.`
              : `${service.name} reactivated successfully.`
      )
    } catch (err) {
      setServiceActionError(
          err instanceof Error
              ? err.message
              : 'Unable to update service status.'
      )
    } finally {
      setServiceActionLoadingId(null)
    }
  }
  async function handleAddIncidentUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUpdateSubmitError(null)
    setUpdateSubmitSuccess(null)

    if (!selectedIncident) {
      return
    }

    const message = updateMessage.trim()

    if (!message) {
      setUpdateSubmitError('Enter an investigation update before submitting.')
      return
    }

    if (message.length > 5000) {
      setUpdateSubmitError('An update must not exceed 5,000 characters.')
      return
    }

    setUpdateSubmitting(true)

    try {
      const createdUpdate = await addIncidentUpdate(selectedIncident.id, message)
      setIncidentUpdates((currentUpdates) => [...currentUpdates, createdUpdate])
      setUpdateMessage('')
      setUpdateSubmitSuccess('Investigation update added successfully.')
      setUpdatesError(null)

      // The history endpoint also includes investigation updates.
      try {
        const history = await getIncidentHistory(selectedIncident.id)
        setIncidentHistory(history)
        setHistoryError(null)
      } catch (err) {
        setHistoryError(
            err instanceof Error ? err.message : 'Unable to refresh incident history.',
        )
      }
    } catch (err) {
      setUpdateSubmitError(
          err instanceof Error
              ? err.message
              : 'Unable to add the investigation update.',
      )
    } finally {
      setUpdateSubmitting(false)
    }
  }

  useEffect(() => {
    if (!token) {
      return
    }

    let active = true

    async function loadCurrentUser() {
      setUserLoading(true)

      try {
        const user = await getCurrentUser()

        if (active) {
          setCurrentUser(user)
        }
      } catch (err) {
        if (active) {
          setCurrentUser(null)
          console.error('Unable to load current user:', err)
        }
      } finally {
        if (active) {
          setUserLoading(false)
        }
      }
    }

    void loadCurrentUser()

    return () => {
      active = false
    }
  }, [token])


  useEffect(() => {
    if (!token) {
      return
    }

    let active = true

    async function loadServiceRegistry() {
      setServicesLoading(true)
      setServicesError(null)

      try {
        const result = await getServices()

        if (active) {
          setServices(result)
        }
      } catch (err) {
        if (active) {
          setServices([])
          setServicesError(
              err instanceof Error
                  ? err.message
                  : 'Unable to load services.',
          )
        }
      } finally {
        if (active) {
          setServicesLoading(false)
        }
      }
    }

    void loadServiceRegistry()

    return () => {
      active = false
    }
  }, [token])


  useEffect(() => {
    if (!token) {
      return
    }

    let active = true

    async function loadDashboard() {
      setLoading(true)
      setDashboardError(null)

      try {
        const [incidentPage, dashboardSummary] = await Promise.all([
          getIncidents(currentPage, 10, searchTerm),
          getDashboardSummary(),
        ])

        if (active) {
          setIncidents(incidentPage.content)
          setTotalPages(incidentPage.totalPages)
          setSummary(dashboardSummary)
        }
      } catch (err) {
        if (active) {
          const message =
              err instanceof Error
                  ? err.message
                  : 'Unable to load dashboard data.'

          setDashboardError(message)

          if (
              message.toLowerCase().includes('session is missing or expired')
          ) {
            clearAccessToken()
            setToken(null)
          }
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }


    void loadDashboard()

    return () => {
      active = false
    }
  }, [token, currentPage, searchTerm])

  useEffect(() => {
    if (!token || activeView !== 'activity') {
      return
    }

    let active = true

    async function loadActivity() {
      setActivityLoading(true)
      setActivityError(null)

      try {
        const result = await getActivity(activityPageNumber, 20)

        if (active) {
          setActivityEvents(result.content)
          setActivityTotalPages(result.totalPages)
        }
      } catch (err) {
        if (active) {
          const message =
              err instanceof Error
                  ? err.message
                  : 'Unable to load incident activity.'

          setActivityError(message)

          if (
              message.toLowerCase().includes('session is missing or expired')
          ) {
            clearAccessToken()
            setToken(null)
          }
        }
      } finally {
        if (active) {
          setActivityLoading(false)
        }
      }
    }

    void loadActivity()

    return () => {
      active = false
    }
  }, [token, activeView, activityPageNumber])

  useEffect(() => {
    if (!token || activeView !== 'metrics') {
      return
    }

    let active = true

    async function loadEngineeringMetrics() {
      setEngineeringMetricsLoading(true)
      setEngineeringMetricsError(null)

      try {
        const result = await getEngineeringMetrics(metricsDays)

        if (active) {
          setEngineeringMetrics(result)
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error
              ? err.message
              : 'Unable to load engineering metrics.'
          setEngineeringMetricsError(message)

          if (message.toLowerCase().includes('session is missing or expired')) {
            clearAccessToken()
            setToken(null)
          }
        }
      } finally {
        if (active) {
          setEngineeringMetricsLoading(false)
        }
      }
    }

    void loadEngineeringMetrics()

    return () => {
      active = false
    }
  }, [token, activeView, metricsDays, metricsRefreshKey])

  useEffect(() => {
    if (!token || !currentUser || currentUser.role !== 'ADMIN' || activeView !== 'users') {
      return
    }

    let active = true

    async function fetchUsers() {
      setUsersLoading(true)
      setUsersError(null)

      try {
        const result = await getUsers()
        if (active) {
          setUsers(result)
        }
      } catch (err) {
        if (active) {
          setUsersError(
              err instanceof Error ? err.message : 'Unable to load users.',
          )
        }
      } finally {
        if (active) {
          setUsersLoading(false)
        }
      }
    }

    void fetchUsers()

    return () => {
      active = false
    }
  }, [token, currentUser, activeView])

  async function loadAssignableUsers() {
    setAssigneesLoading(true)
    setAssignmentError(null)

    try {
      const users = await getAssignableUsers()
      setAssignableUsers(users)
    } catch (err) {
      setAssignableUsers([])
      setAssignmentError(
          err instanceof Error
              ? err.message
              : 'Unable to load eligible assignees.',
      )
    } finally {
      setAssigneesLoading(false)
    }
  }
  async function loadUsers() {
    setUsersLoading(true)
    setUsersError(null)

    try {
      const response = await getUsers()
      setUsers(response)
    } catch (err) {
      setUsersError(
          err instanceof Error ? err.message : 'Unable to load users.',
      )
    } finally {
      setUsersLoading(false)
    }
  }

  async function handleUserStatusChange(user: CurrentUser) {
    if (userActionLoadingId !== null) return

    setUserActionError(null)
    setUserActionSuccess(null)
    setUserActionLoadingId(user.id)

    try {
      const updatedUser = user.active
          ? await deactivateUser(user.id)
          : await reactivateUser(user.id)

      setUsers((currentUsers) =>
          currentUsers.map((existingUser) =>
              existingUser.id === updatedUser.id ? updatedUser : existingUser,
          ),
      )
      setUserActionSuccess(
          `${updatedUser.displayName} has been ${updatedUser.active ? 'reactivated' : 'deactivated'} successfully.`,
      )
    } catch (err) {
      setUserActionError(
          err instanceof Error ? err.message : 'Unable to update the user account status.',
      )
    } finally {
      setUserActionLoadingId(null)
    }
  }

  async function handleCreateUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUserFormError(null)
    setUserFormSuccess(null)

    if (currentUser?.role !== 'ADMIN') {
      setUserFormError('Only administrators can create users.')
      return
    }

    const displayName = newUserName.trim()
    const userEmail = newUserEmail.trim().toLowerCase()

    if (!displayName || !userEmail || !newUserPassword) {
      setUserFormError('Name, email, and password are required.')
      return
    }

    if (displayName.length > 100) {
      setUserFormError('Display name cannot exceed 100 characters.')
      return
    }

    if (userEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail)) {
      setUserFormError('Enter a valid email address.')
      return
    }

    if (newUserPassword.length < 8 || newUserPassword.length > 72) {
      setUserFormError('Password must be between 8 and 72 characters.')
      return
    }

    const request: CreateUserRequest = {
      displayName,
      email: userEmail,
      password: newUserPassword,
      role: newUserRole,
    }

    setUserCreationLoading(true)

    try {
      const createdUser = await createUser(request)
      setUsers((current) =>
          current.some((user) => user.id === createdUser.id)
              ? current
              : [...current, createdUser],
      )
      setNewUserName('')
      setNewUserEmail('')
      setNewUserPassword('')
      setNewUserRole('RESPONDER')
      setShowUserForm(false)
      setUserFormSuccess(`User ${createdUser.email} created successfully.`)
    } catch (err) {
      setUserFormError(
          err instanceof Error ? err.message : 'Unable to create user.',
      )
    } finally {
      setUserCreationLoading(false)
    }
  }

  async function handleCreateIncident(
      event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()
    setCreateError(null)
    setCreateSuccess(null)

    const title = createTitle.trim()
    const description = createDescription.trim()

    if (!title || !description) {
      setCreateError('Title and description are required.')
      return
    }

    if (title.length > 200) {
      setCreateError('Title must not exceed 200 characters.')
      return
    }

    setCreateLoading(true)

    try {
      const created = await createIncident({
        title,
        description,
        severity: createSeverity,
        ...(createServiceId ? { serviceId: Number(createServiceId) } : {}),
      })

      // Creation succeeded. Close the form and confirm the saved incident.
      setCreateTitle('')
      setCreateDescription('')
      setCreateSeverity('MEDIUM')
      setCreateServiceId('')
      setShowCreateForm(false)
      setCreateSuccess(
          `Incident ${formatIncidentId(created.id)} created successfully.`,
      )

      // Refresh dashboard data independently of the successful creation.
      try {
        const [incidentPage, dashboardSummary] = await Promise.all([
          getIncidents(0, 10),
          getDashboardSummary(),
        ])

        setIncidents(incidentPage.content)
        setTotalPages(incidentPage.totalPages)
        setSummary(dashboardSummary)
        setDashboardError(null)
      } catch {
        setDashboardError(
            'The incident was created, but dashboard data could not be refreshed. Reload the page to try again.',
        )
      }
    } catch (err) {
      setCreateError(
          err instanceof Error
              ? err.message
              : 'Unable to create the incident.',
      )
    } finally {
      setCreateLoading(false)
    }
  }

  if (sessionChecking) {
    return (
        <div className="app-loading">
          Restoring your session…
        </div>
    )
  }
  if (!token) {
    return (
        <main className="login-page">
          <section className="login-card">
            <a className="login-brand" href="#login">
              <span className="brand-mark">D</span>
              <span>
              <strong>DevOpsHub</strong>
              <small>ENGINEERING OPERATIONS</small>
            </span>
            </a>

            <div className="login-heading">
              <div className="eyebrow">WELCOME BACK</div>
              <h1>Sign in to DevOpsHub</h1>
              <p>
                Sign in to manage incidents and coordinate engineering
                investigations.
              </p>
            </div>

            {loginError && (
                <div className="login-error" role="alert">
                  {loginError}
                </div>
            )}

            <form className="login-form" onSubmit={handleLogin}>
              <label htmlFor="email">Email address</label>
              <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  required
                  disabled={loginLoading}
              />

              <label htmlFor="password">Password</label>
              <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  maxLength={72}
                  required
                  disabled={loginLoading}
              />

              <button
                  className="primary-button login-submit"
                  type="submit"
                  disabled={loginLoading}
              >
                {loginLoading ? 'Signing in…' : 'Sign in'}
              </button>
            </form>

            <p className="login-footnote">
              Access is controlled by your DevOpsHub account permissions.
            </p>
          </section>
        </main>
    )
  }


  if (selectedIncident || detailLoading || detailError) {
    return (
        <main className="main-content">
          <header className="topbar mobile-detail-topbar">
            <nav className="breadcrumb mobile-workspace-breadcrumb" aria-label="Breadcrumb">
              <button
                  type="button"
                  className="breadcrumb-home"
                  onClick={() => {
                    setSelectedIncident(null)
                    navigate('/dashboard')
                  }}
              >
                DevOpsHub
              </button>

              <span aria-hidden="true">›</span>

              <button
                  type="button"
                  className="breadcrumb-link"
                  onClick={() => {
                    setSelectedIncident(null)
                    setDetailError(null)
                    setIncidentUpdates([])
                    setUpdatesError(null)
                    setUpdateMessage('')
                    setUpdateSubmitError(null)
                    setUpdateSubmitSuccess(null)
                    setIncidentHistory([])
                    setHistoryError(null)
                    navigate('/incidents')
                  }}
              >
                Incidents
              </button>

              <span aria-hidden="true">›</span>

              <span className="breadcrumb-current" aria-current="page">
      {selectedIncident
          ? formatIncidentId(selectedIncident.id)
          : 'Incident details'}
    </span>
            </nav>
          </header>
          <section className="page-content">
            <nav className="incident-page-navigation" aria-label="Breadcrumb">
              <button
                  type="button"
                  className="breadcrumb-home"
                  onClick={() => navigate('/dashboard')}
              >
                DevOpsHub
              </button>
              <span className="incident-breadcrumb-separator">/</span>
              <button
                  type="button"
                  className="incident-back-link"
                  onClick={() => {
                    setSelectedIncident(null)
                    setDetailError(null)
                    setIncidentUpdates([])
                    setUpdatesError(null)
                    setUpdateMessage('')
                    setUpdateSubmitError(null)
                    setUpdateSubmitSuccess(null)
                    setIncidentHistory([])
                    setHistoryError(null)
                    navigate('/incidents')
                  }}
              >
                <span aria-hidden="true">←</span> Incident queue
              </button>
              <span className="incident-breadcrumb-separator">/</span>
              <span className="incident-breadcrumb-current" aria-current="page">Incident details</span>
            </nav>

            {detailLoading && <p>Loading incident details...</p>}

            {detailError && (
                <div role="alert" className="error-banner">
                  {detailError}
                </div>
            )}

            {selectedIncident && (
                <section className="incident-details incident-details-redesigned">
                  <div className="incident-hero">
                    <div className="incident-hero-copy">
                      <div className="incident-hero-meta">
                        <span className="incident-reference">{formatIncidentId(selectedIncident.id)}</span>
                        <span className={`status status-${selectedIncident.status.toLowerCase()}`}>
                          {formatStatus(selectedIncident.status)}
                        </span>
                        <span className={`severity severity-${selectedIncident.severity.toLowerCase()}`}>
                          <span className="severity-dot" /> {selectedIncident.severity}
                        </span>
                      </div>
                      <h1>{selectedIncident.title}</h1>
                      <p className="incident-summary">{selectedIncident.description}</p>
                    </div>
                    <div className="incident-hero-updated">
                      <span>Last updated</span>
                      <strong>{new Date(selectedIncident.updatedAt).toLocaleString()}</strong>
                    </div>
                  </div>

                  <div className="incident-detail-layout incident-detail-layout-redesigned">
                    {currentUser &&
                        (currentUser.role === 'ADMIN' || currentUser.role === 'RESPONDER') && (
                            <section className="incident-transition-panel incident-action-card" aria-labelledby="transition-heading">
                              <h2 id="transition-heading">Incident status</h2>

                              <p>
                                Current status: <strong>{formatStatus(selectedIncident.status)}</strong>
                              </p>

                              {selectedIncident.status === 'OPEN' && (
                                  <button
                                      className="primary-button"
                                      type="button"
                                      disabled={transitionLoading}
                                      onClick={() => void handleIncidentTransition('IN_PROGRESS')}
                                  >
                                    {transitionLoading ? 'Updating…' : 'Start investigation'}
                                  </button>
                              )}

                              {selectedIncident.status === 'IN_PROGRESS' && (
                                  <button
                                      className="primary-button"
                                      type="button"
                                      disabled={transitionLoading}
                                      onClick={() => void handleIncidentTransition('RESOLVED')}
                                  >
                                    {transitionLoading ? 'Updating…' : 'Resolve incident'}
                                  </button>
                              )}

                              {selectedIncident.status === 'RESOLVED' && (
                                  <button
                                      className="secondary-button"
                                      type="button"
                                      disabled={transitionLoading}
                                      onClick={() => void handleIncidentTransition('IN_PROGRESS')}
                                  >
                                    {transitionLoading ? 'Updating…' : 'Reopen incident'}
                                  </button>
                              )}

                              {transitionError && (
                                  <div className="error-banner" role="alert">
                                    {transitionError}
                                  </div>
                              )}

                              {transitionSuccess && (
                                  <div className="success-banner" role="status">
                                    {transitionSuccess}
                                  </div>
                              )}

                              {userLoading && <p>Checking permissions…</p>}
                            </section>
                        )}

                    <dl className="incident-metadata-grid incident-metadata-card">
                      <div className="incident-metadata-item">
                        <dt>Status</dt>
                        <dd>{formatStatus(selectedIncident.status)}</dd>
                      </div>

                      <div className="incident-metadata-item">
                        <dt>Severity</dt>
                        <dd>{selectedIncident.severity}</dd>
                      </div>

                      <div className="incident-metadata-item">
                        <dt>Service</dt>
                        <dd>{selectedIncident.serviceName ?? 'No service associated'}</dd>
                      </div>

                      <div className="incident-metadata-item">
                        <dt>Assignee</dt>
                        <dd>{formatAssignee(selectedIncident)}</dd>
                      </div>

                      <div className="incident-metadata-item">
                        <dt>Created</dt>
                        <dd>{new Date(selectedIncident.createdAt).toLocaleString()}</dd>
                      </div>

                      <div className="incident-metadata-item">
                        <dt>Last updated</dt>
                        <dd>{new Date(selectedIncident.updatedAt).toLocaleString()}</dd>
                      </div>
                    </dl>
                  </div>
                </section>
            )}

            {selectedIncident &&
                currentUser &&
                (currentUser.role === 'ADMIN' || currentUser.role === 'RESPONDER') && (
                    <section className="incident-transition-panel incident-assignment-card" aria-labelledby="assignment-heading">
                      <h2 id="assignment-heading">Assign incident</h2>

                      {assigneesLoading ? (
                          <p>Loading eligible assignees…</p>
                      ) : assignmentError && assignableUsers.length === 0 ? (
                          <p>Eligible assignees could not be loaded. See the error below and try again.</p>
                      ) : assignableUsers.length === 0 ? (
                          <p>No eligible assignees are available.</p>
                      ) : (
                          <form
                              onSubmit={(event) => {
                                event.preventDefault()
                                void handleAssignIncident()
                              }}
                          >
                            <label htmlFor="incident-assignee">Assignee</label>
                            <select
                                id="incident-assignee"
                                value={assigneeSelection}
                                onChange={(event) => {
                                  setAssigneeSelection(event.target.value)
                                  setAssignmentError(null)
                                  setAssignmentSuccess(null)
                                }}
                                disabled={assignmentLoading}
                                required
                            >
                              <option value="">Select an assignee</option>
                              {assignableUsers.map((user) => (
                                  <option key={user.id} value={user.id}>
                                    {user.displayName} ({user.role}) — {user.email}
                                  </option>
                              ))}
                            </select>

                            <button
                                type="submit"
                                className="primary-button"
                                disabled={assignmentLoading || !assigneeSelection}
                            >
                              {assignmentLoading ? 'Assigning…' : 'Assign incident'}
                            </button>
                          </form>
                      )}

                      {assignmentError && (
                          <div className="error-banner" role="alert">
                            <span>{assignmentError}</span>
                            {assignableUsers.length === 0 && !assigneesLoading && (
                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() => void loadAssignableUsers()}
                                >
                                  Retry loading assignees
                                </button>
                            )}
                          </div>
                      )}

                      {assignmentSuccess && (
                          <div className="success-banner" role="status">
                            {assignmentSuccess}
                          </div>
                      )}
                    </section>
                )}
            {selectedIncident && (
                <section className="incident-updates-panel" aria-labelledby="incident-updates-heading">
                  <div className="incident-updates-heading">
                    <div>
                      <h2 id="incident-updates-heading">Investigation updates</h2>
                      <p>Record findings, progress, and relevant investigation notes.</p>
                    </div>
                    <span className="incident-updates-count">{incidentUpdates.length}</span>
                  </div>

                  {updatesLoading ? (
                      <p className="incident-updates-message">Loading investigation updates…</p>
                  ) : updatesError ? (
                      <div className="error-banner" role="alert">
                        <span>{updatesError}</span>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={async () => {
                              if (!selectedIncident) {
                                return
                              }
                              setUpdatesLoading(true)
                              setUpdatesError(null)
                              try {
                                const updates = await getIncidentUpdates(selectedIncident.id)
                                setIncidentUpdates(updates)
                              } catch (err) {
                                setUpdatesError(
                                    err instanceof Error
                                        ? err.message
                                        : 'Unable to load investigation updates.',
                                )
                              } finally {
                                setUpdatesLoading(false)
                              }
                            }}
                        >
                          Retry
                        </button>
                      </div>
                  ) : incidentUpdates.length === 0 ? (
                      <p className="incident-updates-empty">
                        No investigation updates yet. Add the first note below.
                      </p>
                  ) : (
                      <ol className="incident-updates-list">
                        {incidentUpdates.map((update) => (
                            <li className="incident-update-item" key={update.id}>
                              <div className="incident-update-meta">
                                <span>Investigation note</span>
                                <time dateTime={update.createdAt}>
                                  {new Date(update.createdAt).toLocaleString()}
                                </time>
                              </div>
                              <p>{update.message}</p>
                            </li>
                        ))}
                      </ol>
                  )}

                  <form className="incident-update-form" onSubmit={handleAddIncidentUpdate}>
                    <label htmlFor="incident-update-message">Add an investigation update</label>
                    <textarea
                        id="incident-update-message"
                        value={updateMessage}
                        onChange={(event) => {
                          setUpdateMessage(event.target.value)
                          setUpdateSubmitError(null)
                          setUpdateSubmitSuccess(null)
                        }}
                        placeholder="Record findings, actions taken, or the next investigation step…"
                        rows={5}
                        maxLength={5000}
                        required
                        disabled={updateSubmitting}
                    />
                    <div className="incident-update-form-footer">
                      <span>{updateMessage.length}/5000 characters</span>
                      <button
                          className="primary-button"
                          type="submit"
                          disabled={updateSubmitting || !updateMessage.trim() || updateMessage.length > 5000}
                      >
                        {updateSubmitting ? 'Saving update…' : 'Add update'}
                      </button>
                    </div>

                    {updateSubmitError && (
                        <div className="error-banner" role="alert">{updateSubmitError}</div>
                    )}
                    {updateSubmitSuccess && (
                        <div className="success-banner" role="status">{updateSubmitSuccess}</div>
                    )}
                  </form>
                </section>
            )}

            {selectedIncident && (
                <section className="incident-history-panel" aria-labelledby="incident-history-heading">
                  <div className="incident-history-heading">
                    <div>
                      <h2 id="incident-history-heading">Incident history</h2>
                      <p>Chronological record of important incident events.</p>
                    </div>
                    <span className="incident-history-count">{incidentHistory.length}</span>
                  </div>

                  {historyLoading ? (
                      <p className="incident-history-message">Loading incident history…</p>
                  ) : historyError ? (
                      <div className="error-banner" role="alert">
                        <span>{historyError}</span>
                        <button
                            type="button"
                            className="secondary-button"
                            onClick={async () => {
                              setHistoryLoading(true)
                              setHistoryError(null)
                              try {
                                const history = await getIncidentHistory(selectedIncident.id)
                                setIncidentHistory(history)
                              } catch (err) {
                                setHistoryError(
                                    err instanceof Error ? err.message : 'Unable to load incident history.',
                                )
                              } finally {
                                setHistoryLoading(false)
                              }
                            }}
                        >
                          Retry
                        </button>
                      </div>
                  ) : incidentHistory.length === 0 ? (
                      <p className="incident-history-empty">No history events are available for this incident yet.</p>
                  ) : (
                      <ol className="incident-history-list">
                        {incidentHistory.map((item, index) => (
                            <li className="incident-history-item" key={`${item.createdAt}-${item.type}-${index}`}>
                              <span className="incident-history-marker" aria-hidden="true" />
                              <div className="incident-history-entry">
                                <div className="incident-history-meta">
                                  <strong>{formatHistoryType(item.type)}</strong>
                                  <time dateTime={item.createdAt}>
                                    {new Date(item.createdAt).toLocaleString()}
                                  </time>
                                </div>
                                <p>{item.details}</p>
                              </div>
                            </li>
                        ))}
                      </ol>
                  )}
                </section>
            )}
          </section>
        </main>
    )
  }

  const filteredUsers = users
      .filter((user) => {
        if (userStatusFilter === 'ACTIVE') return user.active
        if (userStatusFilter === 'DEACTIVATED') return !user.active
        return true
      })
      .sort((first, second) => {
        const comparison = first.displayName.localeCompare(second.displayName)
        return userSortOrder === 'ASC' ? comparison : -comparison
      })
  const paginatedUsers = filteredUsers.slice(userPage * userPageSize, (userPage + 1) * userPageSize)
  const userTotalPages = Math.ceil(filteredUsers.length / userPageSize)

  const filteredServices = [...services]
      .filter(service => {
        if (serviceStatusFilter === 'ACTIVE') {
          return service.active
        }

        if (serviceStatusFilter === 'DEACTIVATED') {
          return !service.active
        }

        return true
      })
      .sort((a, b) => {
        const comparison = a.name.localeCompare(b.name)

        return serviceSortOrder === 'ASC'
            ? comparison
            : -comparison
      })
  const paginatedServices = filteredServices.slice(
      servicePage * servicePageSize,
      (servicePage + 1) * servicePageSize,
  )
  const serviceTotalPages = Math.ceil(filteredServices.length / servicePageSize)

  // Responder workload pagination (client-side).
  const responderWorkload = engineeringMetrics?.assigneeWorkload ?? []
  const responderAssignedCount =
      engineeringMetrics?.assignmentSummary?.assigned ?? 0
  const responderTotalPages = Math.max(
      1,
      Math.ceil(responderWorkload.length / RESPONDERS_PER_PAGE),
  )
  // Keep the displayed page valid if refreshed metrics contain fewer responders.
  const safeResponderPage = Math.min(responderPage, responderTotalPages)
  const paginatedResponders = responderWorkload.slice(
      (safeResponderPage - 1) * RESPONDERS_PER_PAGE,
      safeResponderPage * RESPONDERS_PER_PAGE,
  )

  const metrics = [
    {
      label: 'Open incidents',
      value: summary?.openIncidents,
      note: 'Awaiting investigation',
      icon: '◷',
    },
    {
      label: 'In progress',
      value: summary?.inProgressIncidents,
      note: 'Currently being investigated',
      icon: '↗',
    },
    {
      label: 'Critical incidents',
      value: summary?.criticalSeverityIncidents,
      note: 'Require immediate attention',
      icon: '!',
    },
    {
      label: 'Resolved incidents',
      value: summary?.resolvedIncidents,
      note: 'Total resolved incidents',
      icon: '✓',
    },
  ]

  return (
      <div className="app-shell">
        {showMobileMenu && (
            <button
                className="mobile-menu-backdrop"
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setShowMobileMenu(false)}
            />
        )}
        <aside className={`sidebar ${showMobileMenu ? 'mobile-menu-open' : ''}`} id="primary-navigation">
          <a className="brand" href="/dashboard" onClick={(event) => { event.preventDefault(); navigate('/dashboard') }} aria-label="DevOpsHub home">
            <span className="brand-mark">D</span>
            <span>
            <strong>DevOpsHub</strong>
            <small>ENGINEERING OPERATIONS</small>
          </span>
          </a>

          <div className="workspace-label">WORKSPACE</div>

          <nav className="navigation" aria-label="Main navigation">
            <button
                className={`nav-item ${activeView === 'metrics' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  navigate('/metrics')
                  setShowMobileMenu(false)
                  setSelectedIncident(null)
                }}
                aria-current={activeView === 'metrics' ? 'page' : undefined}
            >
              <span>▥</span> Engineering Metrics
            </button>
            <button
                className={`nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  navigate('/dashboard')
                  setShowMobileMenu(false)
                  setSelectedIncident(null)
                }}
                aria-current={activeView === 'dashboard' ? 'page' : undefined}
            >
              <span>▦</span> Dashboard
            </button>

            <button
                className={`nav-item ${activeView === 'incidents' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  navigate('/incidents')
                  setShowMobileMenu(false)
                  setSelectedIncident(null)
                }}
                aria-current={activeView === 'incidents' ? 'page' : undefined}
            >
              <span>◉</span> Incidents
              <span className="nav-count">
      {loading ? '—' : (summary?.openIncidents ?? 0)}
    </span>
            </button>

            <button
                className={`nav-item ${activeView === 'services' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  navigate('/services')
                  setShowMobileMenu(false)
                  setSelectedIncident(null)
                }}
                aria-current={activeView === 'services' ? 'page' : undefined}
            >
              <span>▤</span> Services
            </button>

            <button
                className={`nav-item ${activeView === 'activity' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  navigate('/activity')
                  setShowMobileMenu(false)
                  setSelectedIncident(null)
                }}
                aria-current={activeView === 'activity' ? 'page' : undefined}
            >
              <span>↻</span> Activity
            </button>

            {currentUser?.role === 'ADMIN' && (
                <button
                    className={`nav-item ${activeView === 'users' ? 'active' : ''}`}
                    type="button"
                    onClick={() => {
                      navigate('/users')
                      setShowMobileMenu(false)
                      setSelectedIncident(null)
                    }}
                    aria-current={activeView === 'users' ? 'page' : undefined}
                >
                  <span>♙</span> Users
                </button>
            )}
          </nav>

          <div className="sidebar-bottom">
            <div className="profile">
              <div className="avatar" aria-hidden="true">
                {getUserInitials(currentUser)}
              </div>
              <div className="profile-copy">
                <strong>{currentUser?.displayName || 'DevOpsHub User'}</strong>
                <small>{currentUser?.role || 'Signed in'}</small>
              </div>
              <b>
                <button
                    className="logout-button"
                    type="button"
                    onClick={handleLogout}
                    disabled={!currentUser && !token}
                    aria-label="Sign out of DevOpsHub"
                >
                  Sign out
                </button></b>
            </div>
          </div>
        </aside>

        <main className="main-content" id="dashboard">
          <header className="topbar">
            <button
                className="mobile-menu-toggle"
                type="button"
                aria-label={showMobileMenu ? 'Close navigation menu' : 'Open navigation menu'}
                aria-controls="primary-navigation"
                aria-expanded={showMobileMenu}
                onClick={() => setShowMobileMenu((open) => !open)}
            >
              <span aria-hidden="true">{showMobileMenu ? '×' : '☰'}</span>
            </button>
            <nav
                className="breadcrumb mobile-workspace-breadcrumb"
                aria-label="Breadcrumb"
            >
              <button
                  type="button"
                  className="breadcrumb-home"
                  onClick={() => {
                    navigate('/dashboard')
                    setSelectedIncident(null)
                  }}
              >
                DevOpsHub
              </button>

              <span aria-hidden="true">›</span>

              <span className="breadcrumb-current" aria-current="page">
    {activeView === 'dashboard' && 'Dashboard'}
                {activeView === 'incidents' && 'Incidents'}
                {activeView === 'services' && 'Services'}
                {activeView === 'activity' && 'Activity'}
                {activeView === 'users' && 'Users'}
                {activeView === 'metrics' && 'Engineering Metrics'}
  </span>
            </nav>
            <div className="topbar-right">
              <div className="account-menu">
                <button
                    className="avatar top-avatar account-menu-trigger"
                    type="button"
                    aria-label="Open account menu"
                    aria-haspopup="menu"
                    aria-expanded={showProfileMenu}
                    onClick={() => setShowProfileMenu((open) => !open)}
                >
                  {getUserInitials(currentUser)}
                </button>

                {showProfileMenu && (
                    <div className="account-menu-popover" role="menu">
                      <div className="account-menu-identity">
                        <div className="avatar account-menu-avatar" aria-hidden="true">
                          {getUserInitials(currentUser)}
                        </div>

                        <div className="account-menu-copy">
                          <strong>
                            {currentUser?.displayName || 'DevOpsHub User'}
                          </strong>
                          <span>
                {currentUser?.email || 'Loading account…'}
              </span>
                        </div>
                      </div>

                      <div className="account-menu-role">
                        <span>Account role</span>
                        <strong>{currentUser?.role || '—'}</strong>
                      </div>

                      <button
                          className="account-menu-signout"
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                      >
                        <span aria-hidden="true">↪</span>
                        Sign out
                      </button>
                    </div>
                )}
              </div>
            </div>
          </header>

          <section className="page-content">
            <div className="page-heading">
              <div>
                <div className="eyebrow">ENGINEERING OVERVIEW</div>
                <h1>
                  {activeView === 'dashboard' && 'Incident dashboard'}
                  {activeView === 'incidents' && 'Incidents'}
                  {activeView === 'services' && 'Services'}
                  {activeView === 'activity' && 'Activity'}
                  {activeView === 'users' && 'User management'}
                  {activeView === 'metrics' && 'Engineering Metrics'}
                </h1>
                <p>
                  {activeView === 'metrics'
                      ? 'Understand incident trends and severity across your engineering services.'
                      : 'Monitor incidents, coordinate investigations, and track resolution.'}
                </p>
              </div>

              {(activeView === 'dashboard' || activeView === 'incidents') && (
                  <button
                      className="primary-button"
                      type="button"
                      onClick={() => {
                        setCreateError(null)
                        setCreateSuccess(null)
                        setShowCreateForm(true)
                      }}
                  >
                    <span>＋</span> Create incident
                  </button>
              )}
              {activeView === 'users' && currentUser?.role === 'ADMIN' && (
                  <button
                      className="primary-button"
                      type="button"
                      onClick={() => {
                        setUserFormError(null)
                        setUserFormSuccess(null)
                        setShowUserForm((current) => !current)
                      }}
                  >
                    + Add User
                  </button>
              )}
              {activeView === 'services' && currentUser?.role === 'ADMIN' && (
                  <button
                      className="primary-button"
                      type="button"
                      onClick={() => {
                        setServiceFormError(null)
                        setServiceFormSuccess(null)
                        setShowServiceForm(current => !current)
                      }}
                  >
                    + Add Service
                  </button>
              )}
            </div>

            {activeView === 'users' ? (
                currentUser?.role !== 'ADMIN' ? (
                    <section className="incidents-panel">
                      <div className="error-banner" role="alert">
                        You do not have permission to access user management.
                      </div>
                    </section>
                ) : (
                    <section className="incidents-panel">
                      {showUserForm && (
                          <div className="create-panel">
                            <h2>Create a user account</h2>
                            <form className="create-form" onSubmit={handleCreateUser}>
                              <label htmlFor="new-user-name">Display name</label>
                              <input
                                  id="new-user-name"
                                  type="text"
                                  value={newUserName}
                                  onChange={(event) => setNewUserName(event.target.value)}
                                  placeholder="e.g. Alex Morgan"
                                  maxLength={100}
                                  autoComplete="name"
                                  required
                                  disabled={userCreationLoading}
                              />

                              <label htmlFor="new-user-email">Email address</label>
                              <input
                                  id="new-user-email"
                                  type="email"
                                  value={newUserEmail}
                                  onChange={(event) => setNewUserEmail(event.target.value)}
                                  placeholder="alex@company.com"
                                  maxLength={254}
                                  autoComplete="email"
                                  required
                                  disabled={userCreationLoading}
                              />

                              <label htmlFor="new-user-password">Temporary password</label>
                              <input
                                  id="new-user-password"
                                  type="password"
                                  value={newUserPassword}
                                  onChange={(event) => setNewUserPassword(event.target.value)}
                                  placeholder="At least 8 characters"
                                  minLength={8}
                                  maxLength={72}
                                  autoComplete="new-password"
                                  required
                                  disabled={userCreationLoading}
                              />

                              <label htmlFor="new-user-role">Role</label>
                              <select
                                  id="new-user-role"
                                  value={newUserRole}
                                  onChange={(event) => setNewUserRole(event.target.value as UserRole)}
                                  disabled={userCreationLoading}
                              >
                                <option value="ADMIN">Admin</option>
                                <option value="RESPONDER">Responder</option>
                                <option value="VIEWER">Viewer</option>
                              </select>

                              {userFormError && (
                                  <div className="error-banner" role="alert">{userFormError}</div>
                              )}

                              <div className="form-actions">
                                <button className="primary-button" type="submit" disabled={userCreationLoading}>
                                  {userCreationLoading ? 'Creating user…' : 'Create user'}
                                </button>
                                <button
                                    className="secondary-button"
                                    type="button"
                                    onClick={() => {
                                      setShowUserForm(false)
                                      setUserFormError(null)
                                    }}
                                    disabled={userCreationLoading}
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          </div>
                      )}

                      {userFormSuccess && (
                          <div className="success-banner" role="status">{userFormSuccess}</div>
                      )}

                      <div className="panel-heading">
                        <div>
                          <h2>Registered users</h2>
                          <p>Manage the accounts and roles that can access DevOpsHub.</p>
                        </div>
                        <span>{filteredUsers.length} of {users.length} users</span>
                      </div>

                      {userActionSuccess && (
                          <div className="success-banner user-action-message" role="status">{userActionSuccess}</div>
                      )}
                      {userActionError && (
                          <div className="error-banner user-action-message" role="alert">{userActionError}</div>
                      )}

                      <div className="user-management-toolbar">
                        <div className="user-filter-control">
                          <label htmlFor="user-status-filter">Account status</label>
                          <select
                              id="user-status-filter"
                              value={userStatusFilter}
                              onChange={(event) => { setUserStatusFilter(event.target.value as 'ALL' | 'ACTIVE' | 'DEACTIVATED'); setUserPage(0) }}
                          >
                            <option value="ALL">All users</option>
                            <option value="ACTIVE">Active</option>
                            <option value="DEACTIVATED">Deactivated</option>
                          </select>
                        </div>
                        <div className="user-filter-control">
                          <label htmlFor="user-sort-order">Sort by name</label>
                          <select
                              id="user-sort-order"
                              value={userSortOrder}
                              onChange={(event) => { setUserSortOrder(event.target.value as 'ASC' | 'DESC'); setUserPage(0) }}
                          >
                            <option value="ASC">A to Z</option>
                            <option value="DESC">Z to A</option>
                          </select>
                        </div>
                      </div>

                      {usersLoading ? (
                          <p role="status" className="user-table-message">Loading users…</p>
                      ) : usersError ? (
                          <div className="error-banner user-action-message" role="alert">
                            <span>{usersError}</span>
                            <button className="secondary-button" type="button" onClick={() => void loadUsers()}>
                              Retry
                            </button>
                          </div>
                      ) : filteredUsers.length === 0 ? (
                          <p className="user-table-message">
                            {users.length === 0 ? 'No users were found.' : 'No users match the selected status.'}
                          </p>
                      ) : (
                          <div className="table-scroll">
                            <table className="incident-table">
                              <thead>
                              <tr>
                                <th>USER</th>
                                <th>EMAIL</th>
                                <th>ROLE</th>
                                <th>STATUS</th>
                                <th>CREATED</th>
                                <th>ACTION</th>
                              </tr>
                              </thead>
                              <tbody>
                              {paginatedUsers.map((user) => (
                                  <tr key={user.id}>
                                    <td>{user.displayName}</td>
                                    <td>{user.email}</td>
                                    <td>{user.role}</td>
                                    <td>
                                        <span className={`user-status-badge ${user.active ? 'user-status-active' : 'user-status-deactivated'}`}>
                                          {user.active ? 'Active' : 'Deactivated'}
                                        </span>
                                    </td>
                                    <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</td>
                                    <td>
                                      {user.id === currentUser?.id ? (
                                          <span className="user-self-label">Current account</span>
                                      ) : (
                                          <button
                                              type="button"
                                              className={`user-status-action ${user.active ? 'user-deactivate-button' : 'user-reactivate-button'}`}
                                              disabled={userActionLoadingId !== null}
                                              onClick={() => void handleUserStatusChange(user)}
                                          >
                                            {userActionLoadingId === user.id
                                                ? 'Updating…'
                                                : user.active ? 'Deactivate' : 'Reactivate'}
                                          </button>
                                      )}
                                    </td>
                                  </tr>
                              ))}
                              </tbody>
                            </table>
                          </div>
                      )}
                      {!usersLoading && !usersError && filteredUsers.length > 0 && (
                          <div className="management-pagination">
                            <span>
                              Showing {userPage * userPageSize + 1}–
                              {Math.min((userPage + 1) * userPageSize, filteredUsers.length)} of {filteredUsers.length} users
                            </span>
                            <div className="management-pagination-actions">
                              <button className="pagination-button" type="button" disabled={userPage === 0}
                                      onClick={() => setUserPage(page => Math.max(0, page - 1))}>Previous</button>
                              <span>Page {userPage + 1} of {userTotalPages}</span>
                              <button className="pagination-button" type="button" disabled={userPage + 1 >= userTotalPages}
                                      onClick={() => setUserPage(page => page + 1)}>Next</button>
                            </div>
                          </div>
                      )}
                    </section>
                )
            ) : activeView === 'services' ? (
                <section className="incidents-panel">
                  {currentUser?.role === 'ADMIN' && showServiceForm && (
                      <div className="create-panel">
                        <h2>Register a new service</h2>

                        <form className="create-form" onSubmit={handleCreateService}>
                          <label htmlFor="service-name">Service Name</label>
                          <input
                              id="service-name"
                              type="text"
                              value={serviceName}
                              onChange={event => setServiceName(event.target.value)}
                              placeholder="e.g. Payment API"
                              maxLength={150}
                              required
                              disabled={serviceSubmitting}
                          />

                          <label htmlFor="service-description">Description</label>
                          <textarea
                              id="service-description"
                              value={serviceDescription}
                              onChange={event => setServiceDescription(event.target.value)}
                              placeholder="Describe what this service does..."
                              maxLength={5000}
                              rows={4}
                              disabled={serviceSubmitting}
                          />

                          {serviceFormError && (
                              <div className="error-banner" role="alert">
                                {serviceFormError}
                              </div>
                          )}

                          <div className="form-actions">
                            <button
                                className="primary-button"
                                type="submit"
                                disabled={serviceSubmitting}
                            >
                              {serviceSubmitting ? 'Creating...' : 'Create Service'}
                            </button>

                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => setShowServiceForm(false)}
                                disabled={serviceSubmitting}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                  )}

                  {serviceFormSuccess && (
                      <div className="success-banner" role="status">
                        {serviceFormSuccess}
                      </div>
                  )}

                  <div className="panel-heading">
                    <div>
                      <h2>Registered services</h2>
                      <p>Manage services associated with your engineering incidents.</p>
                    </div>

                    <span>{filteredServices.length} of {services.length} services</span>
                  </div>

                  {serviceActionSuccess && (
                      <div className="success-banner" role="status">
                        {serviceActionSuccess}
                      </div>
                  )}

                  {serviceActionError && (
                      <div className="error-banner" role="alert">
                        {serviceActionError}
                      </div>
                  )}

                  <div className="user-management-toolbar">
                    <div className="user-filter-control">
                      <label htmlFor="service-status-filter">Service status</label>

                      <select
                          id="service-status-filter"
                          value={serviceStatusFilter}
                          onChange={event => {
                            setServiceStatusFilter(
                                event.target.value as 'ALL' | 'ACTIVE' | 'DEACTIVATED'
                            )
                            setServicePage(0)
                          }}
                      >
                        <option value="ALL">All services</option>
                        <option value="ACTIVE">Active</option>
                        <option value="DEACTIVATED">Deactivated</option>
                      </select>
                    </div>

                    <div className="user-filter-control">
                      <label htmlFor="service-sort-order">Sort by name</label>

                      <select
                          id="service-sort-order"
                          value={serviceSortOrder}
                          onChange={event => {
                            setServiceSortOrder(event.target.value as 'ASC' | 'DESC')
                            setServicePage(0)
                          }}
                      >
                        <option value="ASC">A to Z</option>
                        <option value="DESC">Z to A</option>
                      </select>
                    </div>
                  </div>

                  {servicesLoading ? (
                      <p role="status">Loading services...</p>
                  ) : servicesError ? (
                      <div className="error-banner" role="alert">
                        {servicesError}
                      </div>
                  ) : filteredServices.length === 0 ? (
                      <p>
                        {services.length === 0
                            ? 'No services have been registered yet.'
                            : 'No services match the selected status.'}
                      </p>
                  ) : (
                      <div className="table-scroll">
                        <table className="incident-table">
                          <thead>
                          <tr>
                            <th>SERVICE</th>
                            <th>DESCRIPTION</th>
                            <th>STATUS</th>
                            <th>CREATED</th>
                            {currentUser?.role === 'ADMIN' && <th>ACTION</th>}
                          </tr>
                          </thead>

                          <tbody>
                          {paginatedServices.map(service => (
                              <tr key={service.id}>
                                <td>{service.name}</td>

                                <td>{service.description || '—'}</td>

                                <td>
                        <span
                            className={`user-status-badge ${
                                service.active
                                    ? 'user-status-active'
                                    : 'user-status-deactivated'
                            }`}
                        >
                            {service.active ? 'Active' : 'Deactivated'}
                        </span>
                                </td>

                                <td>
                                  {service.createdAt
                                      ? new Date(service.createdAt).toLocaleDateString()
                                      : '—'}
                                </td>

                                {currentUser?.role === 'ADMIN' && (
                                    <td>
                                      <button
                                          type="button"
                                          className={`user-status-action ${
                                              service.active
                                                  ? 'user-deactivate-button'
                                                  : 'user-reactivate-button'
                                          }`}
                                          disabled={serviceActionLoadingId !== null}
                                          onClick={() =>
                                              void handleServiceStatusChange(service)
                                          }
                                      >
                                        {serviceActionLoadingId === service.id
                                            ? 'Updating...'
                                            : service.active
                                                ? 'Deactivate'
                                                : 'Reactivate'}
                                      </button>
                                    </td>
                                )}
                              </tr>
                          ))}
                          </tbody>
                        </table>
                      </div>
                  )}
                  {!servicesLoading && !servicesError && filteredServices.length > 0 && (
                      <div className="management-pagination">
                        <span>
                          Showing {servicePage * servicePageSize + 1}–
                          {Math.min((servicePage + 1) * servicePageSize, filteredServices.length)} of {filteredServices.length} services
                        </span>
                        <div className="management-pagination-actions">
                          <button className="pagination-button" type="button" disabled={servicePage === 0}
                                  onClick={() => setServicePage(page => Math.max(0, page - 1))}>Previous</button>
                          <span>Page {servicePage + 1} of {serviceTotalPages}</span>
                          <button className="pagination-button" type="button" disabled={servicePage + 1 >= serviceTotalPages}
                                  onClick={() => setServicePage(page => page + 1)}>Next</button>
                        </div>
                      </div>
                  )}
                </section>
            ) : activeView === 'activity' ? (
                <section className="incidents-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Incident activity</h2>
                      <p>
                        A chronological feed of recorded incident events.
                      </p>
                    </div>
                  </div>

                  {activityLoading ? (
                      <p role="status">Loading incident activity...</p>
                  ) : activityError ? (
                      <p className="activity-error" role="alert">
                        {activityError}
                      </p>
                  ) : activityEvents.length === 0 ? (
                      <div className="activity-empty">
                        <h3>No activity recorded yet</h3>
                        <p>
                          Incident creation, assignments, status changes and
                          investigation updates will appear here.
                        </p>
                        <button
                            className="secondary-button"
                            type="button"
                            onClick={() => navigate('/incidents')}
                        >
                          Browse incidents
                        </button>
                      </div>
                  ) : (
                      <>
                        <ol className="activity-list activity-timeline">
                          {activityEvents.map((event) => (
                              <li className={`activity-item activity-event-${event.type.toLowerCase()}`} key={event.id}>
                                <span className="activity-timeline-marker" aria-hidden="true">
                                  {event.type === 'INCIDENT_CREATED' ? '+' : event.type === 'INCIDENT_ASSIGNED' ? '↗' : event.type === 'STATUS_CHANGED' ? '⇄' : event.type === 'SEVERITY_CHANGED' ? '!' : '✎'}
                                </span>
                                <div className="activity-item-heading">
                                  <div>
                                    <strong>
                                      {formatHistoryType(event.type)}
                                    </strong>
                                    <span className="activity-event-type">{event.type.replaceAll('_', ' ')}</span>
                                    <p className="activity-incident">
                                      {formatIncidentId(event.incidentId)} ·{' '}
                                      {event.incidentTitle}
                                    </p>
                                  </div>

                                  <time dateTime={event.createdAt}>
                                    {new Date(event.createdAt).toLocaleString()}
                                  </time>
                                </div>

                                <p className="activity-details">
                                  {event.details}
                                </p>
                              </li>
                          ))}
                        </ol>

                        <div className="activity-pagination">

                          <button
                              className="pagination-button"
                              type="button"
                              disabled={activityPageNumber === 0 || activityLoading}
                              onClick={() =>
                                  setActivityPageNumber((page) => Math.max(0, page - 1))
                              }
                          >
                            Previous
                          </button>

                          <span>
                        Page {activityPageNumber + 1} of{' '}
                            {activityTotalPages}
                      </span>

                          <button
                              className="pagination-button"
                              type="button"
                              disabled={
                                  activityPageNumber + 1 >= activityTotalPages ||
                                  activityLoading
                              }
                              onClick={() =>
                                  setActivityPageNumber((page) => page + 1)
                              }
                          >
                            Next
                          </button>
                        </div>
                      </>
                  )}
                </section>
            ) : activeView === 'metrics' ? (


                <section className="incidents-panel engineering-metrics-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Incident trends</h2>
                      <p>Incident creation and severity distribution for the selected period.</p>
                    </div>
                    <div className="user-filter-control">
                      <label htmlFor="metrics-period">Reporting period</label>
                      <select
                          id="metrics-period"
                          value={metricsDays}
                          onChange={(event) => {
                            setMetricsDays(Number(event.target.value) as 7 | 30 | 90)
                            setResponderPage(1)
                          }}
                          disabled={engineeringMetricsLoading}
                      >
                        <option value={7}>Last 7 days</option>
                        <option value={30}>Last 30 days</option>
                        <option value={90}>Last 90 days</option>
                      </select>
                    </div>
                  </div>

                  {engineeringMetricsLoading ? (
                      <p role="status">Loading engineering metrics…</p>
                  ) : engineeringMetricsError ? (
                      <div className="error-banner" role="alert">
                        <span>{engineeringMetricsError}</span>
                        <button className="secondary-button" type="button" onClick={() => setMetricsRefreshKey(current => current + 1)}>
                          Retry
                        </button>
                      </div>
                  ) : engineeringMetrics ? (
                      <>
                        <div className="metrics-grid">
                          <article className="metric-card">
                            <div className="metric-top">
                              <span className="metric-label">Incidents created</span>
                              <span className="metric-icon metric-icon-0">＋</span>
                            </div>
                            <div className="metric-value">{engineeringMetrics.totalIncidentsCreated}</div>
                            <div className="metric-note">During the last {engineeringMetrics.days} days</div>
                          </article>
                          <article className="metric-card">
                            <div className="metric-top">
                              <span className="metric-label">Reporting window</span>
                              <span className="metric-icon metric-icon-1">◷</span>
                            </div>
                            <div className="metric-value">{engineeringMetrics.days} days</div>
                            <div className="metric-note">
                              {new Date(engineeringMetrics.startDate).toLocaleDateString()} – {new Date(engineeringMetrics.endDate).toLocaleDateString()}
                            </div>
                          </article>
                        </div>


                        <div className="engineering-metrics-visuals">
                          <IncidentTrendChart
                              data={engineeringMetrics.incidentTrends ?? []}
                          />

                          <section className="engineering-severity-card">
                            <div className="engineering-severity-heading">
                              <div>
                                <h2>Severity distribution</h2>
                                <p>
                                  How newly created incidents are distributed by severity.
                                </p>
                              </div>
                            </div>

                            <div className="engineering-severity-list">
                              {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'

                              ] as const).map((severity) => {
                                const count =
                                    engineeringMetrics.severityDistribution?.[severity] ?? 0

                                const total = engineeringMetrics.totalIncidentsCreated

                                const percentage = total > 0
                                    ? (count / total) * 100
                                    : 0

                                return (
                                    <div className="engineering-severity-row" key={severity}>
                                      <div className="engineering-severity-label">
              <span className={`severity severity-${severity.toLowerCase()}`}>
                <span className="severity-dot" />
                {severity}
              </span>

                                        <strong>{count}</strong>
                                      </div>

                                      <div
                                          className="engineering-severity-track"
                                          aria-label={`${severity}: ${count} incidents`}
                                      >
                                        <div
                                            className={`engineering-severity-fill severity-fill-${severity.toLowerCase()}`}
                                            style={{ width: `${percentage}%` }}
                                        />
                                      </div>

                                      <span className="engineering-severity-percentage">
              {percentage.toFixed(1)}%
            </span>
                                    </div>
                                )
                              })}
                            </div>
                          </section>
                        </div>

                        <section className="engineering-service-card">
                          <div className="engineering-service-heading">
                            <div>
                              <h2>Service-wise incident breakdown</h2>
                              <p>
                                Distribution of incidents across registered services.
                              </p>
                            </div>
                          </div>

                          {engineeringMetrics.totalIncidentsCreated === 0 ? (
                              <p className="engineering-service-empty">
                                No incidents were created during this reporting period.
                              </p>
                          ) : (
                              <div className="engineering-service-list">
                                {(engineeringMetrics.serviceDistribution ?? []).map(
                                    (service) => {
                                      const total =
                                          engineeringMetrics.totalIncidentsCreated

                                      const percentage =
                                          (service.incidentCount / total) * 100

                                      return (
                                          <div
                                              className="engineering-service-row"
                                              key={service.serviceName}
                                          >
                                            <div className="engineering-service-info">
                                        <span className="engineering-service-name">
                                          {service.serviceName}
                                        </span>

                                              <strong>
                                                {service.incidentCount}
                                              </strong>
                                            </div>

                                            <div
                                                className="engineering-service-track"
                                                role="progressbar"
                                                aria-label={`${service.serviceName}: ${percentage.toFixed(1)}%`}
                                                aria-valuenow={Number(percentage.toFixed(1))}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                            >
                                              <div
                                                  className={`engineering-service-fill ${
                                                      service.serviceName === 'Unassigned'
                                                          ? 'engineering-service-fill-unassigned'
                                                          : ''
                                                  }`}
                                                  style={{
                                                    width: `${percentage}%`,
                                                  }}
                                              />
                                            </div>

                                            <span className="engineering-service-percentage">
                                        {percentage.toFixed(1)}%
                                      </span>
                                          </div>
                                      )
                                    },
                                )}

                                {(engineeringMetrics.serviceDistribution ?? []).length === 0 && (
                                    <p className="engineering-service-empty">
                                      No service breakdown is available.
                                    </p>
                                )}
                              </div>
                          )}
                        </section>


                        <section className="engineering-status-card">
                          <div className="engineering-status-heading">
                            <div>
                              <h2>Incident status distribution</h2>
                              <p>
                                Current status of incidents created during this reporting period.
                              </p>
                            </div>
                          </div>

                          <div className="engineering-status-list">
                            {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((status) => {
                              const count =
                                  engineeringMetrics.statusDistribution?.find(
                                      (item) => item.status === status,
                                  )?.incidentCount ?? 0

                              const total = engineeringMetrics.totalIncidentsCreated

                              const percentage =
                                  total > 0 ? (count / total) * 100 : 0

                              const statusLabel = status.replace('_', ' ')

                              return (
                                  <div className="engineering-status-row" key={status}>
                                    <div className="engineering-status-info">
            <span className={`engineering-status-badge status-${status.toLowerCase()}`}>
              {statusLabel}
            </span>

                                      <strong>{count}</strong>
                                    </div>

                                    <div
                                        className="engineering-status-track"
                                        role="progressbar"
                                        aria-label={`${statusLabel}: ${count} incidents`}
                                        aria-valuenow={Number(percentage.toFixed(1))}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                    >
                                      <div
                                          className={`engineering-status-fill engineering-status-fill-${status.toLowerCase()}`}
                                          style={{ width: `${percentage}%` }}
                                      />
                                    </div>

                                    <span className="engineering-status-percentage">
            {percentage.toFixed(1)}%
          </span>
                                  </div>
                              )
                            })}
                          </div>
                        </section>

                        <section className="engineering-assignment-card">
                          <div className="engineering-assignment-heading">
                            <div>
                              <h2>Incident assignment overview</h2>
                              <p>
                                Assigned and unassigned incidents during this reporting period.
                              </p>
                            </div>
                          </div>

                          {(() => {
                            const assigned =
                                engineeringMetrics.assignmentSummary?.assigned ?? 0

                            const unassigned =
                                engineeringMetrics.assignmentSummary?.unassigned ?? 0

                            const total = assigned + unassigned

                            const assignedPercentage =
                                total > 0 ? (assigned / total) * 100 : 0

                            const unassignedPercentage =
                                total > 0 ? (unassigned / total) * 100 : 0

                            return (
                                <div className="engineering-assignment-summary">
                                  <div className="engineering-assignment-stat">
                                    <div className="engineering-assignment-stat-info">
                                      <span>Assigned</span>
                                      <strong>{assigned}</strong>
                                    </div>

                                    <div className="engineering-assignment-track">
                                      <div
                                          className="engineering-assignment-fill assigned"
                                          style={{ width: `${assignedPercentage}%` }}
                                      />
                                    </div>

                                    <span className="engineering-assignment-percentage">
            {assignedPercentage.toFixed(1)}%
          </span>
                                  </div>

                                  <div className="engineering-assignment-stat">
                                    <div className="engineering-assignment-stat-info">
                                      <span>Unassigned</span>
                                      <strong>{unassigned}</strong>
                                    </div>

                                    <div className="engineering-assignment-track">
                                      <div
                                          className="engineering-assignment-fill unassigned"
                                          style={{ width: `${unassignedPercentage}%` }}
                                      />
                                    </div>

                                    <span className="engineering-assignment-percentage">
            {unassignedPercentage.toFixed(1)}%
          </span>
                                  </div>
                                </div>
                            )
                          })()}
                        </section>

                        <section className="engineering-workload-card">
                          <div className="engineering-workload-heading">
                            <div>
                              <h2>Responder workload</h2>
                              <p>
                                Distribution of assigned incidents across responders.
                              </p>
                            </div>
                          </div>

                          {responderWorkload.length === 0 ? (
                              <p className="engineering-workload-empty">
                                No assigned incidents during this reporting period.
                              </p>
                          ) : (
                              <>
                                <div className="engineering-workload-list">
                                  {paginatedResponders.map((responder) => {
                                    const percentage =
                                        responderAssignedCount > 0
                                            ? (responder.incidentCount / responderAssignedCount) * 100
                                            : 0

                                    return (
                                        <div
                                            className="engineering-workload-row"
                                            key={responder.assigneeId}
                                        >
                                          <div className="engineering-workload-info">
                                            <span className="engineering-workload-name">
                                              {responder.assigneeName}
                                              <small>ID: {responder.assigneeId}</small>
                                            </span>

                                            <strong>{responder.incidentCount}</strong>
                                          </div>

                                          <div
                                              className="engineering-workload-track"
                                              role="progressbar"
                                              aria-label={`${responder.assigneeName}, user ${responder.assigneeId}: ${percentage.toFixed(1)}% of assigned incidents`}
                                              aria-valuenow={Number(percentage.toFixed(1))}
                                              aria-valuemin={0}
                                              aria-valuemax={100}
                                          >
                                            <div
                                                className="engineering-workload-fill"
                                                style={{ width: `${percentage}%` }}
                                            />
                                          </div>

                                          <span className="engineering-workload-percentage">
                                            {percentage.toFixed(1)}%
                                          </span>
                                        </div>
                                    )
                                  })}
                                </div>

                                {responderWorkload.length > RESPONDERS_PER_PAGE && (
                                    <div className="engineering-pagination">
                                      <span className="engineering-pagination-info">
                                        Showing {(safeResponderPage - 1) * RESPONDERS_PER_PAGE + 1}
                                        {' '}–{' '}
                                        {Math.min(
                                            safeResponderPage * RESPONDERS_PER_PAGE,
                                            responderWorkload.length,
                                        )}
                                        {' '}of {responderWorkload.length} responders
                                      </span>

                                      <div className="engineering-pagination-actions">
                                        <button
                                            type="button"
                                            disabled={safeResponderPage === 1}
                                            onClick={() =>
                                                setResponderPage(page => Math.max(1, Math.min(page, responderTotalPages) - 1))
                                            }
                                        >
                                          Previous
                                        </button>

                                        <span>
                                          Page {safeResponderPage} of {responderTotalPages}
                                        </span>

                                        <button
                                            type="button"
                                            disabled={safeResponderPage >= responderTotalPages}
                                            onClick={() =>
                                                setResponderPage(page => Math.min(responderTotalPages, Math.min(page, responderTotalPages) + 1))
                                            }
                                        >
                                          Next
                                        </button>
                                      </div>
                                    </div>
                                )}
                              </>
                          )}
                        </section>


                      </>
                  ) : (
                      <p>No engineering metrics are available.</p>
                  )}
                </section>
            ) : (
                <>
                  {createSuccess && (
                      <div className="success-banner" role="status">
                        <span>{createSuccess}</span>
                        <button
                            type="button"
                            onClick={() => setCreateSuccess(null)}
                            aria-label="Dismiss success message"
                        >
                          ×
                        </button>
                      </div>
                  )}

                  {showCreateForm && (
                      <section
                          className="create-panel"
                          aria-labelledby="create-incident-heading"
                      >
                        <div className="create-panel-heading">
                          <div>
                            <h2 id="create-incident-heading">Create incident</h2>
                            <p>
                              Record an issue for your engineering team to investigate.
                            </p>
                          </div>

                          <button
                              className="secondary-button"
                              type="button"
                              disabled={createLoading}
                              onClick={() => {
                                setShowCreateForm(false)
                                setCreateError(null)
                              }}
                          >
                            Cancel
                          </button>
                        </div>

                        {createError && (
                            <div className="login-error" role="alert">
                              {createError}
                            </div>
                        )}

                        <form className="create-form" onSubmit={handleCreateIncident}>
                          <label htmlFor="incident-title">Title</label>
                          <input
                              id="incident-title"
                              value={createTitle}
                              onChange={(event) => setCreateTitle(event.target.value)}
                              maxLength={200}
                              placeholder="e.g. Payment API returning HTTP 500"
                              required
                              disabled={createLoading}
                          />
                          <small className="field-hint">
                            {createTitle.length}/200 characters
                          </small>

                          <label htmlFor="incident-description">Description</label>
                          <textarea
                              id="incident-description"
                              value={createDescription}
                              onChange={(event) =>
                                  setCreateDescription(event.target.value)
                              }
                              placeholder="Describe the issue and its observed impact."
                              rows={5}
                              required
                              disabled={createLoading}
                          />

                          <label htmlFor="incident-severity">Severity</label>
                          <select
                              id="incident-severity"
                              value={createSeverity}
                              onChange={(event) =>
                                  setCreateSeverity(
                                      event.target.value as IncidentSeverity,
                                  )
                              }
                              disabled={createLoading}
                          >
                            <option value="LOW">Low</option>
                            <option value="MEDIUM">Medium</option>
                            <option value="HIGH">High</option>
                            <option value="CRITICAL">Critical</option>
                          </select>

                          <label htmlFor="incident-service">Service (optional)</label>
                          <select
                              id="incident-service"
                              value={createServiceId}
                              onChange={(event) => setCreateServiceId(event.target.value)}
                              disabled={createLoading || servicesLoading}
                          >
                            <option value="">No service associated</option>
                            {services
                                .filter(service => service.active)
                                .map(service => (
                                    <option key={service.id} value={service.id}>
                                      {service.name}
                                    </option>
                                ))}
                          </select>
                          {servicesLoading && <small className="field-hint">Loading services…</small>}
                          {servicesError && (
                              <small className="field-hint" role="status">
                                Services could not be loaded. You can still create an incident without a service.
                              </small>
                          )}

                          <div className="create-form-actions">
                            <button
                                className="secondary-button"
                                type="button"
                                disabled={createLoading}
                                onClick={() => {
                                  setShowCreateForm(false)
                                  setCreateError(null)
                                }}
                            >
                              Cancel
                            </button>

                            <button
                                className="primary-button"
                                type="submit"
                                disabled={createLoading}
                            >
                              {createLoading ? 'Creating…' : 'Create incident'}
                            </button>
                          </div>
                        </form>
                      </section>
                  )}

                  {dashboardError && (
                      <div className="error-banner" role="alert">
                        <strong>Dashboard notice</strong>
                        <span>{dashboardError}</span>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                        >
                          Retry
                        </button>
                      </div>
                  )}

                  {activeView === 'dashboard' && (
                      <div className="metrics-grid">
                        {metrics.map((metric, index) => (
                            <article className="metric-card" key={metric.label}>
                              <div className="metric-top">
                                <span className="metric-label">{metric.label}</span>
                                <span className={`metric-icon metric-icon-${index}`}>
                    {metric.icon}
                  </span>
                              </div>

                              <div className="metric-value">
                                {loading ? '—' : (metric.value ?? '—')}
                              </div>

                              <div className="metric-note">{metric.note}</div>
                            </article>
                        ))}
                      </div>
                  )}

                  <section className="incidents-panel" id="incidents">
                    <div className="panel-heading">
                      <div>
                        <h2>{activeView === 'dashboard' ? 'Recent incidents' : 'All incidents'}</h2>
                        <p>
                          {activeView === 'dashboard'
                              ? 'Review and track the latest engineering incidents.'
                              : 'Search, review, and track engineering incidents.'}
                        </p>
                      </div>

                      {activeView === 'dashboard' && (
                          <button
                              className="secondary-button"
                              type="button"
                              onClick={() => navigate('/incidents')}
                          >
                            View all incidents <span>→</span>
                          </button>
                      )}
                    </div>

                    <div className="table-toolbar">
                      <div className="search-box">
                        <span>⌕</span>
                        <input
                            aria-label="Search incidents"
                            placeholder="Search incidents..."
                            value={searchTerm}
                            onChange={(event) => {
                              setSearchTerm(event.target.value)
                              setCurrentPage(0)
                            }}
                        />
                      </div>

                      <button className="filter-button" type="button" disabled>
                        <span>☷</span> Filters
                      </button>
                    </div>

                    <div className="table-scroll">
                      <table className="incident-table">
                        <thead>
                        <tr>
                          <th>INCIDENT</th>
                          <th>SERVICE</th>
                          <th>SEVERITY</th>
                          <th>STATUS</th>
                          <th>ASSIGNEE</th>
                          <th />
                        </tr>
                        </thead>

                        <tbody>
                        {loading ? (
                            <tr>
                              <td colSpan={6}>Loading incidents…</td>
                            </tr>
                        ) : dashboardError ? (
                            <tr>
                              <td colSpan={6}>
                                Dashboard data may be incomplete. Check the notice above.
                              </td>
                            </tr>
                        ) : incidents.length === 0 ? (
                            <tr>
                              <td colSpan={6}>No incidents found.</td>
                            </tr>
                        ) : (
                            incidents.map((incident) => (
                                <tr key={incident.id}>
                                  <td>
                                    <button
                                        className="incident-title-button"
                                        type="button"
                                        onClick={() => void handleOpenIncident(incident.id)}
                                    >
                                      {incident.title}
                                    </button>
                                    <div className="incident-id">
                                      {formatIncidentId(incident.id)}
                                    </div>
                                  </td>

                                  <td>
                                    <span className="service-name">{incident.serviceName ?? '—'}</span>
                                  </td>

                                  <td>
                          <span
                              className={`severity severity-${incident.severity.toLowerCase()}`}
                          >
                            <span className="severity-dot" />
                            {incident.severity}
                          </span>
                                  </td>

                                  <td>
                          <span
                              className={`status status-${incident.status.toLowerCase()}`}
                          >
                            {formatStatus(incident.status)}
                          </span>
                                  </td>

                                  <td>
                          <span className="assignee">
                            <span className="assignee-avatar">
                              {incident.assigneeEmail
                                  ? incident.assigneeEmail[0].toUpperCase()
                                  : '?'}
                            </span>
                            {formatAssignee(incident)}
                          </span>
                                  </td>

                                  <td>
                                    <button
                                        className="row-menu"
                                        type="button"
                                        aria-label={`Actions for incident ${incident.id}`}
                                        disabled
                                    >
                                      ···
                                    </button>
                                  </td>
                                </tr>
                            ))
                        )}
                        </tbody>
                      </table>
                    </div>
                    <div className="table-footer">
  <span>
    {loading
        ? 'Loading incidents…'
        : dashboardError
            ? 'Dashboard data may be incomplete'
            : `Showing ${incidents.length} of ${summary?.totalIncidents ?? '—'} incidents`}
  </span>

                      <span>
    Page {totalPages === 0 ? 0 : currentPage + 1} of {totalPages}
  </span>

                      <button
                          className="pagination-button"
                          type="button"
                          disabled={loading || currentPage === 0}
                          onClick={() => setCurrentPage(page => Math.max(0, page - 1))}
                      >
                        Previous
                      </button>

                      <button
                          className="pagination-button"
                          type="button"
                          disabled={loading || currentPage + 1 >= totalPages}
                          onClick={() => setCurrentPage(page => page + 1)}
                      >
                        Next
                      </button>
                    </div>
                  </section>
                </>
            )}

            <footer className="page-footer">
              <span>DevOpsHub</span>
              <span>Incident management for engineering teams</span>
              <span>
    Visitors: {visitorCount ?? "—"}
  </span>
            </footer>
          </section>
        </main>
      </div>
  )
}
export default App
