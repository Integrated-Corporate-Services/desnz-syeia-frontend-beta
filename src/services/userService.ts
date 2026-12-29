import { buildBackendUrl } from "../utils/apiConfig";
import { createLogger } from "../utils/logger";
import { getCsrfHeaders } from "../utils/csrf";
import type { User, CreateUserData, UserAccessHistory } from "../types/user";
import type { ServiceResponse } from "../types/common";

const logger = createLogger("userService");

class UserService {
  async getUserAccessHistory(
    userId: string, organisationId?: string, offset = 0
  ): Promise<ServiceResponse<UserAccessHistory>> {
    try {
      const params = new URLSearchParams({ limit: "20", offset: String(offset) });
      if (organisationId) params.set("organisationId", organisationId);
      const response = await fetch(
        buildBackendUrl(`/api/users/${encodeURIComponent(userId)}/access-history?${params}`),
        { credentials: "include" }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: UserAccessHistory = await response.json();
      return { success: true, data };
    } catch (error) {
      logger.error("Failed to fetch user access history:", error);
      return { success: false, message: "Failed to load access history. Please try again." };
    }
  }

  /**
   * Get users for an organization (or all if admin)
   */
  async getUsers(
    orgFilter: string | null = null
  ): Promise<ServiceResponse<User[]>> {
    try {
      const params = new URLSearchParams();
      if (orgFilter) {
        params.append("organisation", orgFilter);
      }
      const url = buildBackendUrl(`/api/users${
        params.toString() ? `?${params.toString()}` : ""
      }`);
      const response = await fetch(url, { credentials: "include" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      // Transform backend response to match frontend User interface
      const transformedData = data.map((user: any) => ({
        id: user.user_id,
        fullName:
          `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
          "Unknown",
        email: user.email,
        organisation: user.organisation_name || "",
        organisationIds: user.organisation_ids || [],
        organisationMemberships: (user.organisation_memberships || []).map((membership: {
          organisation_id: string; organisation_name: string; role: string;
        }) => ({
          organisationId: membership.organisation_id,
          organisationName: membership.organisation_name,
          role: membership.role,
        })),
        role: user.role,
        status: user.status,
        lastLogin: user.last_login_at,
        agencyName: user.agency_name || null,
        isAgent: user.is_agent === true,
      }));
      return {
        success: true,
        data: transformedData,
      };
    } catch (error) {
      logger.error("Failed to fetch users:", error);
      return {
        success: false,
        message: "Failed to fetch users",
      };
    }
  }

  /**
   * Create a new user manually
   */
  async createUser(userData: CreateUserData): Promise<ServiceResponse<User>> {
    try {
      const response = await fetch(buildBackendUrl("/api/users"), {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...getCsrfHeaders()
        },
        credentials: "include",
        body: JSON.stringify(userData)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return {
        success: true,
        data,
        message: "User created successfully",
      };
    } catch (error) {
      logger.error("Failed to create user:", error);
      return {
        success: false,
        message: "Failed to create user",
      };
    }
  }

  /**
   * Update a user's role ("Which role applies to this user?" page)
   */
  async updateUserRole(
    userId: string,
    role: string,
    organisationId?: string
  ): Promise<ServiceResponse<void>> {
    try {
      const requestBody: { role: string; organisationId?: string } = { role };
      if (organisationId) {
        requestBody.organisationId = organisationId;
      }
      const response = await fetch(buildBackendUrl(`/api/users/${userId}/role`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getCsrfHeaders()
        },
        credentials: "include",
        body: JSON.stringify(requestBody)
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        logger.error("Failed to update user role:", {
          error: errorData.error,
          status: response.status,
        });
        return {
          success: false,
          message: errorData.error || "Failed to update user role",
        };
      }
      return {
        success: true,
        message: "User role updated successfully",
      };
    } catch (error: any) {
      logger.error("Failed to update user role:", {
        error: error.message,
      });
      return {
        success: false,
        message: "Failed to update user role",
      };
    }
  }

  /**
   * Suspend/revoke user access
   */
  async suspendUser(
    userId: string,
    reason: string,
    organisationId?: string
  ): Promise<ServiceResponse<void>> {
    try {
      const requestBody: { reason: string; organisationId?: string } = { reason };
      if (organisationId) {
        requestBody.organisationId = organisationId;
      }
      const response = await fetch(buildBackendUrl(`/api/users/${userId}/suspend`), {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          ...getCsrfHeaders()
        },
        credentials: "include",
        body: JSON.stringify(requestBody)
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        logger.error("Failed to suspend user:", {
          error: errorData.error,
          status: response.status,
        });
        return {
          success: false,
          message: errorData.error || "Failed to suspend user",
        };
      }
      return {
        success: true,
        message: "User access revoked successfully",
      };
    } catch (error: any) {
      logger.error("Failed to suspend user:", {
        error: error.message,
      });
      return {
        success: false,
        message: "Failed to suspend user",
      };
    }
  }

  /**
   * Reactivate user
   */
  async reactivateUser(userId: string, organisationId: string): Promise<ServiceResponse<void>> {
    try {
      const response = await fetch(buildBackendUrl(`/api/users/${userId}/reactivate`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getCsrfHeaders()
        },
        credentials: "include",
        body: JSON.stringify({ organisationId })
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return {
        success: true,
        message: "User reactivated successfully",
      };
    } catch (error) {
      logger.error("Failed to reactivate user:", error);
      return {
        success: false,
        message: "Failed to reactivate user",
      };
    }
  }
}

export default new UserService();
