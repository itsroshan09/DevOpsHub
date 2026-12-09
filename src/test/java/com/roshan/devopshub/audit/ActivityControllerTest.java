
package com.roshan.devopshub.audit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ActivityControllerTest {

    private ActivityService activityService;
    private ActivityController controller;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        activityService = mock(ActivityService.class);
        controller = new ActivityController(activityService);

        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .build();
    }

    @Test
    void shouldReturnActivityWithDefaultPagination() throws Exception {
        when(activityService.getActivity(PageRequest.of(0, 20)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));

        mockMvc.perform(get("/api/activity")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.size").value(20));

        verify(activityService).getActivity(PageRequest.of(0, 20));
    }

    @Test
    void shouldUseCustomPaginationParameters() throws Exception {
        when(activityService.getActivity(PageRequest.of(2, 10)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(2, 10), 25));

        mockMvc.perform(get("/api/activity")
                        .param("page", "2")
                        .param("size", "10")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.number").value(2))
                .andExpect(jsonPath("$.size").value(10))
                .andExpect(jsonPath("$.totalElements").value(25))
                .andExpect(jsonPath("$.totalPages").value(3));

        verify(activityService).getActivity(PageRequest.of(2, 10));
    }

    @Test
    void shouldRejectNegativePageNumber() {
        assertThrows(
                IllegalArgumentException.class,
                () -> controller.getActivity(-1, 20)
        );

        verifyNoInteractions(activityService);
    }

    @Test
    void shouldRejectPageSizeBelowMinimum() {
        assertThrows(
                IllegalArgumentException.class,
                () -> controller.getActivity(0, 0)
        );

        verifyNoInteractions(activityService);
    }

    @Test
    void shouldRejectPageSizeAboveMaximum() {
        assertThrows(
                IllegalArgumentException.class,
                () -> controller.getActivity(0, 101)
        );

        verifyNoInteractions(activityService);
    }
}
